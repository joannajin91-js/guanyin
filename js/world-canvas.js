/**
 * 《观自在境》4.0 — 电影级山雾流岚、流金星尘、三炷真香青烟与乌丝栏手写经卷引擎
 */

import { assetUrl } from './config.js?v=1';
import { drawBrushInk, prepareBrushGlyph } from './copy-brush.js?v=1';

export class MistAndBellCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mode = 'panorama';
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.mistClouds = [];
    this.goldDust = [];
    this.windLeaves = [];
    this.bellWaves = [];
    this.waterRipples = [];
    this.stardustBoost = 1.0;
    this.weatherMode = 'mist';
    this.cloudLayerA = null;
    this.cloudLayerB = null;

    this.running = false;
    this._raf = null;

    this.resize();
    this._initParticles();
    this._buildOrganicCloudLayers();
  }

  /**
   * 生成两张水平无缝衔接的分形噪声（fBM）真实云雾离屏纹理，彻底告别生硬椭圆光斑
   */
  _buildOrganicCloudLayers() {
    const makeTile = (seed, contrast, bias) => {
      const cw = 320;
      const ch = 160;
      const off = document.createElement('canvas');
      off.width = cw;
      off.height = ch;
      const octx = off.getContext('2d');
      const img = octx.createImageData(cw, ch);
      const data = img.data;

      // 周期性哈希噪声（保证 x 方向 100% 无缝平铺）
      const hash = (ix, iy, periodX) => {
        const wx = ((ix % periodX) + periodX) % periodX;
        const n = Math.sin(wx * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453;
        return n - Math.floor(n);
      };
      const smoothNoise = (x, y, periodX) => {
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const fx = x - ix;
        const fy = y - iy;
        const ux = fx * fx * (3 - 2 * fx);
        const uy = fy * fy * (3 - 2 * fy);
        const a = hash(ix, iy, periodX);
        const b = hash(ix + 1, iy, periodX);
        const c = hash(ix, iy + 1, periodX);
        const d = hash(ix + 1, iy + 1, periodX);
        return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
      };
      const fbm = (nx, ny) => {
        let val = 0;
        let amp = 0.52;
        let freqX = 4;
        let freqY = 3;
        for (let o = 0; o < 4; o++) {
          val += amp * smoothNoise(nx * freqX, ny * freqY, freqX);
          freqX *= 2;
          freqY *= 2;
          amp *= 0.5;
        }
        return val;
      };

      for (let y = 0; y < ch; y++) {
        const ny = y / ch;
        // 上下边缘自然羽化为 0，中间形成连绵起伏的山岚云带
        const vFade = Math.pow(Math.sin(ny * Math.PI), 1.65);
        for (let x = 0; x < cw; x++) {
          const nx = x / cw;
          const n = fbm(nx, ny);
          const density = Math.max(0, Math.min(1, (n - bias) * contrast)) * vFade;
          const idx = (y * cw + x) * 4;
          data[idx] = 228;
          data[idx + 1] = 232;
          data[idx + 2] = 226;
          data[idx + 3] = Math.round(density * 255);
        }
      }
      octx.putImageData(img, 0, 0);
      return off;
    };

    this.cloudLayerA = makeTile(1.37, 2.35, 0.44);
    this.cloudLayerB = makeTile(7.91, 2.15, 0.47);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = rect.width || window.innerWidth;
    this.height = rect.height || window.innerHeight;
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setMode(mode) {
    this.mode = mode;
  }

  setStardustBoost(val) {
    this.stardustBoost = val || 1.0;
  }

  setWeatherMode(weatherId) {
    this.weatherMode = weatherId || 'mist';
  }

  _initParticles() {
    this.mistClouds = Array.from({ length: 12 }, (_, i) => ({
      x: Math.random(),
      y: 0.42 + (i % 5) * 0.11,
      rx: 190 + Math.random() * 260,
      ry: 42 + Math.random() * 44,
      speed: (i % 2 === 0 ? 1 : 0.72) * (0.005 + Math.random() * 0.008),
      alpha: 0.028 + Math.random() * 0.036,
    }));

    this.goldDust = Array.from({ length: 48 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.55 + Math.random() * 1.25,
      vx: 0.00018 + Math.random() * 0.00028,
      vy: -0.00014 - Math.random() * 0.00028,
      alpha: 0.14 + Math.random() * 0.42,
      phase: Math.random() * Math.PI * 2,
    }));

    // 自然风吹飘落松针与竹/枫叶剪影（灵动、克制、不挡主体）
    this.windLeaves = Array.from({ length: 14 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      len: i % 3 === 0 ? 11 + Math.random() * 7 : 6 + Math.random() * 5,
      wid: i % 3 === 0 ? 1.5 : 3.0 + Math.random() * 1.8,
      vx: 0.00045 + Math.random() * 0.00055,
      vy: 0.00018 + Math.random() * 0.00028,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.022,
      tumblePhase: Math.random() * Math.PI * 2,
      tumbleSpeed: 0.8 + Math.random() * 1.2,
      alpha: 0.24 + Math.random() * 0.28,
      tone: i % 4 === 0 ? [196, 170, 122] : [132, 152, 118],
    }));
  }

  strikeBell() {
    const bx = this.width * 0.165;
    const by = this.height * 0.54;
    const maxR = Math.max(this.width, this.height) * 0.95;
    this.bellWaves.push({ x: bx, y: by, r: 14, maxR, alpha: 0.68 });
    setTimeout(() => {
      this.bellWaves.push({ x: bx, y: by, r: 10, maxR: maxR * 0.8, alpha: 0.45 });
    }, 260);
    setTimeout(() => {
      this.bellWaves.push({ x: bx, y: by, r: 8, maxR: maxR * 0.65, alpha: 0.28 });
    }, 520);
  }

  triggerDewCleanse() {
    const cx = this.width * 0.56;
    const cy = this.height * 0.78;
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        this.waterRipples.push({ x: cx, y: cy, r: 8, maxR: 84, alpha: 0.62 });
      }, i * 170);
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = (t) => {
      if (!this.running) return;
      this._render(t * 0.001);
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
  }

  _render(time) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    ctx.clearRect(0, 0, W, H);

    const mode = this.mode || 'panorama';
    const profile = {
      panorama:  { mist: 1.0,  mistMinY: 0.44, leaves: 10, dust: 0.65 },
      gate:      { mist: 0.88, mistMinY: 0.46, leaves: 14, dust: 0.60 },
      pond:      { mist: 0.72, mistMinY: 0.52, leaves: 4,  dust: 0.35 },
      sanctuary: { mist: 0.28, mistMinY: 0.62, leaves: 0,  dust: 0.38 },
      chant:     { mist: 0.22, mistMinY: 0.54, leaves: 0,  dust: 0.45 },
      copy:      { mist: 0.32, mistMinY: 0.48, leaves: 6,  dust: 0.48 },
      hut:       { mist: 0.92, mistMinY: 0.44, leaves: 11, dust: 0.62 },
    }[mode] || { mist: 0.8, mistMinY: 0.46, leaves: 8, dust: 0.5 };

    // 1. 有机分形流动云雾（双层无缝平铺，丝滑翻涌于山腰/水岸，绝无椭圆光斑与接缝）
    if (profile.mist > 0 && this.cloudLayerA && this.cloudLayerB) {
      const drawSeamlessCloudBand = (tile, yTopRatio, bandHeightRatio, speedPx, alpha, waveAmp, waveFreq) => {
        const tileW = Math.max(W * 1.15, 640);
        const bandH = H * bandHeightRatio;
        const yBase = H * yTopRatio + Math.sin(time * waveFreq) * waveAmp;
        const offset = ((time * speedPx) % tileW + tileW) % tileW;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(tile, offset - tileW, yBase, tileW, bandH);
        ctx.drawImage(tile, offset, yBase, tileW, bandH);
        ctx.restore();
      };

      // 远层慢速流云（沉于山腰与谷底）
      drawSeamlessCloudBand(
        this.cloudLayerA,
        profile.mistMinY,
        0.46,
        11.5,
        0.24 * profile.mist,
        6,
        0.22
      );
      // 近层轻盈薄岚（略快、略低，形成自然层次纵深）
      drawSeamlessCloudBand(
        this.cloudLayerB,
        Math.min(0.68, profile.mistMinY + 0.14),
        0.38,
        18.0,
        0.18 * profile.mist,
        4,
        0.31
      );
    }

    // 3. 风吹松针与竹叶灵动飘拂
    if (profile.leaves > 0) {
      const gustX = 1 + 0.45 * Math.sin(time * 0.42);
      const count = Math.min(profile.leaves, this.windLeaves.length);
      for (let i = 0; i < count; i++) {
        const lf = this.windLeaves[i];
        lf.x += lf.vx * gustX;
        lf.y += lf.vy + Math.sin(time * 0.9 + lf.tumblePhase) * 0.00018;
        lf.angle += lf.spin;
        if (lf.x > 1.06 || lf.y > 1.06) {
          lf.x = -0.05 - Math.random() * 0.12;
          lf.y = Math.random() * 0.72;
        }
        const lx = lf.x * W;
        const ly = lf.y * H;
        const flip = Math.cos(time * lf.tumbleSpeed + lf.tumblePhase);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(lf.angle);
        ctx.scale(1, Math.max(0.24, Math.abs(flip)));
        ctx.fillStyle = `rgba(${lf.tone[0]}, ${lf.tone[1]}, ${lf.tone[2]}, ${lf.alpha})`;
        ctx.beginPath();
        ctx.moveTo(-lf.len * 0.5, 0);
        ctx.quadraticCurveTo(0, -lf.wid, lf.len * 0.5, 0);
        ctx.quadraticCurveTo(0, lf.wid, -lf.len * 0.5, 0);
        ctx.fill();
        ctx.restore();
      }
    }

    // 3. 敲钟与净水交互水波（无任何 AI 光点与人造荧光微尘）
    ctx.save();
    if (this.mode === 'gate') {
      for (let i = this.bellWaves.length - 1; i >= 0; i--) {
        const bw = this.bellWaves[i];
        bw.r += 4.8;
        bw.alpha *= 0.968;
        if (bw.r > bw.maxR || bw.alpha < 0.012) {
          this.bellWaves.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(bw.x, bw.y, bw.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(248, 206, 122, ${bw.alpha})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      for (let i = this.waterRipples.length - 1; i >= 0; i--) {
        const rp = this.waterRipples[i];
        rp.r += 1.1;
        rp.alpha *= 0.955;
        if (rp.r > rp.maxR || rp.alpha < 0.015) {
          this.waterRipples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.36, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(232, 216, 182, ${rp.alpha})`;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

/* ==========================================================================
   第三重：玄岩莲池（流金愿力星尘长河 + 墨石镜水祈愿金莲）
   ========================================================================== */
export class ObsidianLotusCanvas {
  constructor(canvas, onSelectLantern) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSelectLantern = onSelectLantern;
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.streamParticles = [];
    this.lanterns = [];
    this.ripples = [];
    this.running = false;
    this._raf = null;

    this.resize();
    this._initStream();
    this._bindEvents();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = rect.width || window.innerWidth;
    this.height = rect.height || window.innerHeight;
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  _initStream() {
    this.streamParticles = Array.from({ length: 240 }, () => ({
      t: Math.random(),
      speed: 0.0014 + Math.random() * 0.0018,
      spread: (Math.random() - 0.5) * 26,
      r: 0.45 + Math.random() * 1.45,
      twinkle: Math.random() * Math.PI * 2,
    }));
  }

  setLanterns(userWishes, communityWishes) {
    const existingMap = new Map(this.lanterns.map((l) => [l.id, l]));
    const next = [];
    const W = this.width || 1000;
    const H = this.height || 720;
    const sideZones = [0.14, 0.24, 0.68, 0.80, 0.88];

    communityWishes.forEach((cw, idx) => {
      const prev = existingMap.get(cw.id);
      const y = prev ? prev.y : H * (0.64 + (idx % 3) * 0.055);
      const zoneX = sideZones[idx % sideZones.length];
      next.push({
        id: cw.id,
        type: 'community',
        data: cw,
        x: prev ? prev.x : W * (zoneX + (Math.random() - 0.5) * 0.05),
        y,
        vx: (idx % 2 === 0 ? 1 : -1) * 0.045,
        phase: prev ? prev.phase : Math.random() * Math.PI * 2,
        scale: 0.68,
        fulfilled: false,
      });
    });

    userWishes.forEach((uw, idx) => {
      const prev = existingMap.get(uw.id);
      const userZones = [0.22, 0.72, 0.32, 0.82, 0.16, 0.64];
      const y = prev ? prev.y : Math.min(H * 0.86, H * (0.72 + (idx % 3) * 0.055));
      next.push({
        id: uw.id,
        type: 'user',
        data: uw,
        x: prev ? prev.x : W * (userZones[idx % userZones.length] + (Math.random() - 0.5) * 0.04),
        y,
        vx: (idx % 2 === 0 ? 1 : -1) * 0.055,
        phase: prev ? prev.phase : Math.random() * Math.PI * 2,
        scale: uw.fulfilled ? 1.18 : 0.96,
        fulfilled: Boolean(uw.fulfilled),
      });
    });

    this.lanterns = next;
  }

  addRipple(x, y) {
    this.ripples.push({
      x: x ?? this.width * 0.5,
      y: y ?? this.height * 0.74,
      r: 6,
      maxR: 78,
      alpha: 0.62,
    });
  }

  burstWishGold() {
    this.addRipple(this.width * 0.5, this.height * 0.72);
  }

  _bindEvents() {
    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (y > this.height * 0.58) {
        this.addRipple(x, y);
      }

      let hit = null;
      let minDist = 40;
      for (let i = this.lanterns.length - 1; i >= 0; i--) {
        const l = this.lanterns[i];
        const d = Math.hypot(l.x - x, l.y - y);
        if (d < minDist) {
          minDist = d;
          hit = l;
        }
      }
      if (hit && this.onSelectLantern) {
        this.onSelectLantern(hit);
      }
    });
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = (t) => {
      if (!this.running) return;
      this._render(t * 0.001);
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
  }

  _render(time) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    ctx.clearRect(0, 0, W, H);

    // 纯粹镜水水波与漂浮金莲（无 AI 荧光星尘长河）
    ctx.save();
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += 0.95;
      rp.alpha *= 0.965;
      if (rp.r > rp.maxR || rp.alpha < 0.015) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.28, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(238, 198, 118, ${rp.alpha})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    ctx.restore();

    const sorted = [...this.lanterns].sort((a, b) => a.y - b.y);
    for (const l of sorted) {
      l.x += l.vx;
      if (l.x < 48) l.vx = Math.abs(l.vx);
      if (l.x > W - 48) l.vx = -Math.abs(l.vx);
      const bobY = l.y + Math.sin(time * 1.3 + l.phase) * 2.2;
      this._drawSculptedGoldLotus(ctx, l.x, bobY, l.scale, l.type, l.fulfilled, time + l.phase);
    }
  }

  _drawSculptedGoldLotus(ctx, x, y, scale, type, fulfilled, t) {
    const flicker = 0.88 + 0.12 * Math.sin(t * 2.8);
    const r = 16 * scale;

    const refl = ctx.createRadialGradient(x, y + r * 0.65, 1, x, y + r * 0.85, r * 2.4);
    const baseA = fulfilled ? 0.52 : type === 'user' ? 0.38 : 0.20;
    refl.addColorStop(0, `rgba(255, 218, 132, ${baseA * flicker})`);
    refl.addColorStop(1, 'rgba(255, 196, 92, 0)');
    ctx.fillStyle = refl;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.72, r * 2.2, r * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y);

    const angles = [-0.82, -0.42, 0, 0.42, 0.82];
    angles.forEach((a) => {
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, r * 0.24);
      ctx.quadraticCurveTo(r * 0.34, -r * 0.14, 0, -r * 0.72);
      ctx.quadraticCurveTo(-r * 0.34, -r * 0.14, 0, r * 0.24);

      const pg = ctx.createLinearGradient(0, -r * 0.72, 0, r * 0.24);
      if (fulfilled) {
        pg.addColorStop(0, '#fff7dc');
        pg.addColorStop(0.55, '#f0c065');
        pg.addColorStop(1, '#8c6322');
      } else if (type === 'user') {
        pg.addColorStop(0, '#faecc4');
        pg.addColorStop(0.6, '#cfa04e');
        pg.addColorStop(1, '#6e4d1b');
      } else {
        pg.addColorStop(0, 'rgba(236, 224, 198, 0.76)');
        pg.addColorStop(1, 'rgba(112, 92, 56, 0.65)');
      }
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.restore();
    });

    ctx.fillStyle = `rgba(255, 248, 220, ${0.9 * flicker})`;
    ctx.beginPath();
    ctx.arc(0, -r * 0.14, r * 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/* ==========================================================================
   第四重：慈颜圣境（流金星尘丝带 + 精准对齐三炷真香火头的袅袅青烟！）
   ========================================================================== */
export class StoneRimlightCanvas {
  constructor(canvas, getIncenseTipsFn) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.getIncenseTipsFn = getIncenseTipsFn;
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.ribbons = [];
    this.smoke = [];
    this.burstDust = [];
    this.incenseLit = false;
    this.bowAura = 0;
    this.running = false;
    this._raf = null;

    this.resize();
    this._initRibbons();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = rect.width || window.innerWidth;
    this.height = rect.height || window.innerHeight;
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  _initRibbons() {
    this.ribbons = Array.from({ length: 190 }, (_, i) => ({
      band: i % 2,
      p: Math.random(),
      speed: 0.0012 + Math.random() * 0.0016,
      jitterX: (Math.random() - 0.5) * 22,
      jitterY: (Math.random() - 0.5) * 18,
      r: 0.45 + Math.random() * 1.55,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  setIncense(lit) {
    this.incenseLit = lit;
  }

  setBowAura(val) {
    this.bowAura = Math.max(0, Math.min(1, val));
  }

  burstGoldenGrace() {
    // 保持大殿自然实景光影，不叠加 AI 粒子爆裂特效
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = (t) => {
      if (!this.running) return;
      this._render(t * 0.001);
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
  }

  _render(time) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    ctx.clearRect(0, 0, W, H);

    // 纯粹自然实景：仅保留从三炷实体香火头升起的连续真实物理青烟（去除全部 AI 光晕与金色丝带粒子）
    if (this.incenseLit && this.getIncenseTipsFn) {
      const tips = this.getIncenseTipsFn();
      tips.forEach((tip, idx) => {
        this._drawRealisticIncenseSmoke(ctx, tip.x, tip.y - 1, time, idx);
      });
    }
  }

  _drawRealisticIncenseSmoke(ctx, x0, y0, time, idx) {
    const steps = 44;
    const totalH = Math.min(156, this.height * 0.24);
    const phase = idx * 2.35 + 0.6;
    const wind = Math.sin(time * 0.35) * 14 + Math.cos(time * 0.19) * 8;

    // 计算单一连续流体脊线（底部 22% 真实层流笔直上升，中上部随微风与热对流自然卷曲飘散）
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const p = i / steps;
      const y = y0 - p * totalH;
      const laminar = p < 0.22 ? Math.pow(p / 0.22, 2.2) * 3.2 : 3.2 + Math.pow(p - 0.22, 1.48) * 46;
      const curl =
        Math.sin(p * 5.6 - time * 1.18 + phase) * laminar +
        Math.cos(p * 9.2 - time * 1.85 + phase * 1.7) * laminar * 0.32 +
        Math.sin(p * 2.6 - time * 0.62 + idx) * laminar * 0.45 +
        wind * p * p;
      pts.push({ x: x0 + curl, y });
    }

    // 辅助函数：将点列绘制为一条光滑无接缝的二次贝塞尔曲线（整条路径一次 stroke，绝无分段圆点！）
    const traceSmoothPath = (offsetScale = 0, phaseShift = 0) => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const p = i / steps;
        const off = offsetScale * p * p * Math.sin(p * 7.5 - time * 1.3 + phase + phaseShift);
        const cx = pts[i].x + off;
        const cy = pts[i].y;
        const nx = (pts[i].x + pts[i + 1].x) * 0.5 + off;
        const ny = (pts[i].y + pts[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(cx, cy, nx, ny);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
    };

    // 1. 宽柔背景散烟雾层（高模糊、冷灰青色，模拟真实沉香散入殿堂暗影的漫射烟幕）
    ctx.save();
    ctx.filter = 'blur(7px)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const wideGrad = ctx.createLinearGradient(x0, y0, x0, y0 - totalH);
    wideGrad.addColorStop(0, 'rgba(196, 208, 218, 0)');
    wideGrad.addColorStop(0.18, 'rgba(214, 211, 201, 0.06)');
    wideGrad.addColorStop(0.55, 'rgba(223, 218, 206, 0.08)');
    wideGrad.addColorStop(0.85, 'rgba(223, 218, 206, 0.04)');
    wideGrad.addColorStop(1, 'rgba(215, 216, 218, 0)');
    ctx.strokeStyle = wideGrad;
    ctx.lineWidth = 10;
    traceSmoothPath(14, 1.2);
    ctx.stroke();
    ctx.restore();

    // 2. 中层卷曲烟带（轻微柔和模糊、青白通透）
    ctx.save();
    ctx.filter = 'blur(2.8px)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const midGrad = ctx.createLinearGradient(x0, y0, x0, y0 - totalH);
    midGrad.addColorStop(0, 'rgba(210, 224, 236, 0.04)');
    midGrad.addColorStop(0.10, 'rgba(222, 217, 207, 0.16)');
    midGrad.addColorStop(0.45, 'rgba(226, 221, 211, 0.11)');
    midGrad.addColorStop(0.80, 'rgba(220, 222, 224, 0.06)');
    midGrad.addColorStop(1, 'rgba(220, 222, 224, 0)');
    ctx.strokeStyle = midGrad;
    ctx.lineWidth = 3.3;
    traceSmoothPath(-7, 2.4);
    ctx.stroke();
    ctx.restore();

    // 3. 紧贴香头升起的纤细层流主烟丝（极细、真切若游丝，在上升至中段后柔和散开）
    ctx.save();
    ctx.filter = 'blur(0.9px)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const coreGrad = ctx.createLinearGradient(x0, y0, x0, y0 - totalH * 0.72);
    coreGrad.addColorStop(0, 'rgba(228, 238, 246, 0.08)');
    coreGrad.addColorStop(0.08, 'rgba(236, 228, 214, 0.23)');
    coreGrad.addColorStop(0.32, 'rgba(231, 223, 212, 0.11)');
    coreGrad.addColorStop(0.75, 'rgba(222, 226, 230, 0.04)');
    coreGrad.addColorStop(1, 'rgba(222, 226, 230, 0)');
    ctx.strokeStyle = coreGrad;
    ctx.lineWidth = 1.2;
    traceSmoothPath(0, 0);
    ctx.stroke();
    ctx.restore();
  }
}

/* ==========================================================================
   第六重：熟宣抄经室 — 乌丝栏手写体经卷描红长卷画布
   ========================================================================== */
/* ==========================================================================
   第六重：熟宣抄经室 — 逐字米字格手写台 + 乌丝栏熟宣长卷（手写真迹实时落入下方画布）
   ========================================================================== */
export class SutraScrollCopyCanvas {
  constructor(canvas, padCanvas = null, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.padCanvas = padCanvas;
    this.padCtx = padCanvas ? padCanvas.getContext('2d') : null;
    this.callbacks = callbacks;

    this.width = 640;
    this.height = 310;
    this.padSize = 240;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.verseText = '觀自在菩薩行深般若波羅蜜多時照見五蘊皆空';
    this.chapterLabel = '妙法蓮華經 · 觀世音菩薩普門品第二十五';
    this.fontCss = '"Kai Zen", "Kaiti SC", "STKaiti", "KaiTi", "楷体", "Kaiti TC", serif';
    this.sealText = null;

    this.cells = [];
    this.activeIdx = 0;
    this.liveStrokes = [];
    this.currentStroke = null;
    this.pointerId = null;
    this.guidedStroke = null;
    this.brushData = null;
    this.brushLoad = null;
    this.brushError = false;
    this.glyphCache = new Map();
    this._strokeRaf = null;
    this._autoCommitTimer = null;
    this._raf = null;

    this._setup();
    this._bind();
  }

  _setup() {
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    if (this.padCanvas && this.padCtx) {
      this.padCanvas.width = this.padSize * this.dpr;
      this.padCanvas.height = this.padSize * this.dpr;
      this.padCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    this._buildCells();
    this._notifyProgress();
    this.redraw();
  }

  _buildCells() {
    const W = this.width;
    const H = this.height;
    const marginX = 22;
    const marginY = 20;
    const innerW = W - marginX * 2;
    const innerH = H - marginY * 2;
    const cols = 8;
    const colW = (innerW - 8) / cols;
    const rowsPerCol = 6;
    const cellH = (innerH - 16) / rowsPerCol;

    const chars = Array.from(this.verseText);
    this.cells = [];
    chars.forEach((ch, idx) => {
      const colFromRight = Math.floor(idx / rowsPerCol);
      if (colFromRight >= cols - 1) return;
      const row = idx % rowsPerCol;
      const x = marginX + 4 + (cols - 1 - colFromRight) * colW + colW * 0.5;
      const y = marginY + 8 + row * cellH + cellH * 0.52;
      this.cells.push({
        ch,
        idx,
        x,
        y,
        w: colW,
        h: cellH,
        handStrokes: null,
        inkedStrokes: 0,
        commitGlow: 0,
      });
    });
  }

  setPassage(text, chapterLabel, draft) {
    const cleaned = (text.match(/[\p{Unified_Ideograph}〇]/gu) || []).slice(0, 42).join('');
    this.verseText = cleaned || '妙音觀世音梵音海潮音勝彼世間音是故須常念';
    if (chapterLabel) this.chapterLabel = chapterLabel;
    this.clear();
    if (draft?.text !== this.verseText) return;
    for (const record of draft.cells) {
      const cell = this.cells[record.idx];
      if (!cell) continue;
      cell.inkedStrokes = record.inkedStrokes;
      cell.handStrokes = record.handStrokes;
    }
    this.activeIdx = draft.activeIdx;
    if (typeof draft.sealText === 'string') this.sealText = draft.sealText;
    this._notifyProgress();
    this.redraw();
  }

  getDraft() {
    return {
      text: this.verseText,
      activeIdx: this.activeIdx,
      ...(this.sealText ? { sealText: this.sealText } : {}),
      cells: this.cells
        .filter(({ inkedStrokes, handStrokes }) => inkedStrokes || handStrokes?.length)
        .map(({ idx, inkedStrokes, handStrokes }) => ({ idx, inkedStrokes, handStrokes })),
    };
  }

  setFont(fontCss) {
    this.fontCss = fontCss;
    this.redraw();
  }

  loadBrushInk() {
    if (this.brushData || this.brushLoad) return;
    this.brushError = false;
    this.brushLoad = fetch(assetUrl('data/copy-brush-strokes.json?v=1'))
      .then((response) => {
        if (!response.ok) throw new Error(`笔画数据加载失败 (${response.status})`);
        return response.json();
      })
      .then((data) => { this.brushData = data; })
      .catch(() => { this.brushError = true; })
      .finally(() => {
        this.brushLoad = null;
        this._notifyProgress();
        this.redraw();
      });
    this._notifyProgress();
  }

  get hasWritten() {
    return this.cells.some((cell) => cell.inkedStrokes || cell.handStrokes?.length)
      || this.liveStrokes.length > 0 || Boolean(this.guidedStroke && this.pointerId === null);
  }

  _glyph(cell) {
    if (!cell || !this.brushData?.[cell.ch]) return null;
    if (!this.glyphCache.has(cell.ch)) {
      this.glyphCache.set(cell.ch, prepareBrushGlyph(this.brushData[cell.ch]));
    }
    return this.glyphCache.get(cell.ch);
  }

  _isComplete(cell) {
    const glyph = this._glyph(cell);
    return glyph ? cell.inkedStrokes === glyph.length : Boolean(cell.handStrokes?.length);
  }

  stampSeal(sealText) {
    if (this.guidedStroke && this.pointerId === null) this._finishGuidedStroke();
    if (this.liveStrokes.length) this._commitFreehand(true);
    this.sealText = sealText;
    this.redraw();
  }

  clear() {
    this._cancelAutoCommit();
    this._cancelInput();
    this._buildCells();
    this.activeIdx = 0;
    this.liveStrokes = [];
    this.sealText = null;
    this._notifyProgress();
    this.redraw();
  }

  clearCurrentChar() {
    this._cancelAutoCommit();
    this._cancelInput();
    this.liveStrokes = [];
    const cell = this.cells[this.activeIdx];
    if (cell) {
      cell.handStrokes = null;
      cell.inkedStrokes = 0;
      cell.commitGlow = 0;
    }
    this._notifyProgress();
    this.redraw();
  }

  writeNextStroke() {
    if (this.brushError) {
      this.loadBrushInk();
      return true;
    }
    if (!this.brushData || this.pointerId !== null) return false;
    if (this.guidedStroke) this._finishGuidedStroke();
    const cell = this.cells[this.activeIdx];
    const nextStroke = this._glyph(cell)?.[cell.inkedStrokes];
    if (!nextStroke) return this._commitFreehand(false);
    this.guidedStroke = { cell, progress: 0, travelled: 0 };
    this._animateGuidedStroke();
    return true;
  }

  _commitFreehand(silent) {
    this._cancelAutoCommit();
    const cell = this.cells[this.activeIdx];
    if (!cell || !this.liveStrokes.length) return false;

    cell.handStrokes = this.liveStrokes;
    this.liveStrokes = [];
    this.currentStroke = null;
    this._completeCell(cell, silent);
    return true;
  }

  _completeCell(cell, silent = false) {
    cell.commitGlow = 1;
    let nextIdx = this.cells.findIndex((candidate, i) => i > cell.idx && !this._isComplete(candidate));
    if (nextIdx === -1) nextIdx = this.cells.findIndex((candidate) => !this._isComplete(candidate));
    this.activeIdx = nextIdx;
    this._notifyProgress();
    this._kickAnim();
    if (!silent) this.callbacks.onCommitChar?.(nextIdx === -1);
  }

  _releasePointer() {
    const pointerId = this.pointerId;
    this.pointerId = null;
    if (pointerId !== null && this.padCanvas?.hasPointerCapture(pointerId)) {
      this.padCanvas.releasePointerCapture(pointerId);
    }
  }

  _cancelInput() {
    this._releasePointer();
    if (this._strokeRaf !== null) cancelAnimationFrame(this._strokeRaf);
    this._strokeRaf = null;
    this.currentStroke = null;
    this.guidedStroke = null;
  }

  _animateGuidedStroke() {
    const stroke = this.guidedStroke;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || stroke.progress >= .94) {
      this._finishGuidedStroke();
      return;
    }
    const initial = stroke.progress;
    const duration = 130 + (1 - initial) * 220;
    const start = performance.now();
    const tick = (time) => {
      const fraction = Math.min(1, (time - start) / duration);
      if (fraction >= 1) {
        this._finishGuidedStroke();
        return;
      }
      stroke.progress = initial + (1 - initial) * (1 - (1 - fraction) ** 1.5);
      this.redraw();
      this._strokeRaf = requestAnimationFrame(tick);
    };
    this._strokeRaf = requestAnimationFrame(tick);
  }

  _finishGuidedStroke() {
    const cell = this.guidedStroke?.cell;
    this._cancelInput();
    if (!cell) return;
    cell.inkedStrokes += 1;
    if (this._isComplete(cell)) this._completeCell(cell);
    else {
      this._notifyProgress();
      this.redraw();
    }
  }

  _cancelAutoCommit() {
    if (this._autoCommitTimer) {
      clearTimeout(this._autoCommitTimer);
      this._autoCommitTimer = null;
    }
  }

  _scheduleAutoCommit() {
    this._cancelAutoCommit();
    // 抬笔静候约 1.15 秒，若不再补笔则自然落字入卷并切至下一字
    this._autoCommitTimer = setTimeout(() => {
      this._autoCommitTimer = null;
      if (!this.currentStroke && this.liveStrokes.length > 0) {
        this._commitFreehand(false);
      }
    }, 1150);
  }

  getProgress() {
    return { done: this.cells.filter((cell) => this._isComplete(cell)).length, total: this.cells.length };
  }

  _notifyProgress() {
    const current = this.cells[this.activeIdx];
    const glyph = this._glyph(current);
    this.callbacks.onProgressChange?.({
      ...this.getProgress(),
      index: this.activeIdx,
      char: current?.ch || '',
      completedStrokes: current?.inkedStrokes || 0,
      strokeCount: glyph?.length || 0,
      loading: !this.brushData && !this.brushError,
      error: this.brushError,
    });
  }

  _kickAnim() {
    if (this._raf) return;
    const tick = () => {
      this._raf = null;
      let needMore = false;
      for (const cell of this.cells) {
        if (cell.commitGlow > 0.01) {
          cell.commitGlow = Math.max(0, cell.commitGlow - 0.05);
          if (cell.commitGlow > 0.01) needMore = true;
        }
      }
      this.redraw();
      if (needMore) this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  _bind() {
    const pad = this.padCanvas;
    if (pad) {
      const position = (event) => {
        const rect = pad.getBoundingClientRect();
        return {
          x: (event.clientX - rect.left) * this.padSize / rect.width,
          y: (event.clientY - rect.top) * this.padSize / rect.height,
          t: performance.now(),
        };
      };

      pad.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0 || this.pointerId !== null) return;
        if (!this.brushData) {
          this.loadBrushInk();
          return;
        }

        this._cancelAutoCommit();
        if (this.guidedStroke) this._finishGuidedStroke();
        const cell = this.cells[this.activeIdx];
        if (!cell) return;
        const glyph = this._glyph(cell);
        const point = position(event);

        if (glyph) {
          if (!glyph[cell.inkedStrokes]) return;
          this.guidedStroke = { cell, progress: .025, travelled: 0, last: point };
        } else {
          this.currentStroke = [{ ...point, w: 12.5 }];
          this.liveStrokes.push(this.currentStroke);
        }

        this.pointerId = event.pointerId;
        pad.setPointerCapture(event.pointerId);
        this.redraw();
      });

      const move = (event) => {
        if (event.pointerId !== this.pointerId) return;
        const point = position(event);
        if (this.guidedStroke) {
          const stroke = this.guidedStroke;
          stroke.travelled += Math.hypot(point.x - stroke.last.x, point.y - stroke.last.y);
          stroke.last = point;
          const { length } = this._glyph(stroke.cell)[stroke.cell.inkedStrokes];
          const travel = Math.max(12, length * this.padSize * .76 / 1024);
          stroke.progress = Math.min(.96, .025 + stroke.travelled / travel);
        } else {
          const prev = this.currentStroke.at(-1);
          const dist = Math.hypot(point.x - prev.x, point.y - prev.y);
          if (dist < 1.4) return;
          const speed = dist / Math.max(1, point.t - prev.t);
          const width = Math.max(4.5, Math.min(16.5, 14.8 - speed * 5.2));
          this.currentStroke.push({ ...point, w: prev.w * .62 + width * .38 });
        }
        this.redraw();
      };
      pad.addEventListener('pointermove', move);
      pad.addEventListener('pointerup', (event) => {
        if (event.pointerId !== this.pointerId) return;
        move(event);
        this._releasePointer();
        if (this.guidedStroke) this._animateGuidedStroke();
        else {
          this.currentStroke = null;
          this._scheduleAutoCommit();
        }
      });

      const cancel = (event) => {
        if (event.pointerId !== this.pointerId) return;
        if (this.currentStroke) this.liveStrokes.pop();
        this._cancelInput();
        if (this.liveStrokes.length) this._scheduleAutoCommit();
        this.redraw();
      };
      pad.addEventListener('pointercancel', cancel);
      pad.addEventListener('lostpointercapture', cancel);
    }

    this.canvas.addEventListener('click', (event) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) * this.width / rect.width;
      const y = (event.clientY - rect.top) * this.height / rect.height;
      const hit = this.cells.find(
        (cell) => Math.abs(x - cell.x) <= cell.w * .5 && Math.abs(y - cell.y) <= cell.h * .5,
      );
      if (!hit || hit.idx === this.activeIdx || this.pointerId !== null) return;
      if (this.guidedStroke) this._finishGuidedStroke();
      if (this.liveStrokes.length) this._commitFreehand(true);
      this.activeIdx = hit.idx;
      this.liveStrokes = hit.handStrokes ? hit.handStrokes.slice() : [];
      this._notifyProgress();
      this.redraw();
    });
  }

  _drawStrokes(ctx, strokes, { scale = 1, offsetX = 0, offsetY = 0, minWidth = 1.1 } = {}) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1a120b';
    ctx.fillStyle = '#1a120b';
    ctx.shadowColor = 'rgba(26, 17, 10, 0.22)';
    ctx.shadowBlur = scale < 0.4 ? 0.6 : 1.5;

    for (const stroke of strokes) {
      if (stroke.length === 1) {
        ctx.beginPath();
        ctx.arc(
          offsetX + stroke[0].x * scale,
          offsetY + stroke[0].y * scale,
          Math.max(minWidth * 0.6, stroke[0].w * scale * 0.5),
          0,
          Math.PI * 2
        );
        ctx.fill();
        continue;
      }
      for (let i = 1; i < stroke.length; i++) {
        const a = stroke[i - 1];
        const b = stroke[i];
        ctx.beginPath();
        ctx.moveTo(offsetX + a.x * scale, offsetY + a.y * scale);
        ctx.lineTo(offsetX + b.x * scale, offsetY + b.y * scale);
        ctx.lineWidth = Math.max(minWidth, b.w * scale);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _redrawPad() {
    if (!this.padCtx) return;
    const ctx = this.padCtx;
    const S = this.padSize;
    const cell = this.cells[this.activeIdx];

    // 1. 熟宣米字格纸底
    const bg = ctx.createRadialGradient(S * 0.42, S * 0.36, 10, S * 0.5, S * 0.5, S * 0.72);
    bg.addColorStop(0, '#efe1c4');
    bg.addColorStop(0.65, '#dfc8a1');
    bg.addColorStop(1, '#cba97b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);

    // 2. 典雅朱砂米字格虚线
    const m = 12;
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 62, 42, 0.44)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(m, m, S - m * 2, S - m * 2);
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = 'rgba(148, 62, 42, 0.24)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(S * 0.5, m); ctx.lineTo(S * 0.5, S - m);
    ctx.moveTo(m, S * 0.5); ctx.lineTo(S - m, S * 0.5);
    ctx.moveTo(m, m); ctx.lineTo(S - m, S - m);
    ctx.moveTo(S - m, m); ctx.lineTo(m, S - m);
    ctx.stroke();
    ctx.restore();

    const glyph = this._glyph(cell);
    if (glyph) {
      drawBrushInk(ctx, glyph, cell.inkedStrokes, this._strokeProgress(cell), S * .1, S * .1, S * .8, true);
    } else if (cell) {
      ctx.save();
      ctx.fillStyle = 'rgba(92, 64, 34, .19)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `400 ${Math.round(S * .72)}px ${this.fontCss}`;
      ctx.fillText(cell.ch, S * .5, S * .52);
      ctx.restore();
      this._drawStrokes(ctx, this.liveStrokes, { minWidth: 3.2 });
    }
  }

  _strokeProgress(cell) {
    return this.guidedStroke?.cell === cell ? this.guidedStroke.progress : 0;
  }

  redraw() {
    this._redrawPad();

    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;

    // 1. 古旧茶染熟宣底纹
    const pg = ctx.createLinearGradient(0, 0, W, H);
    pg.addColorStop(0, '#dfcdb0');
    pg.addColorStop(0.5, '#d4be98');
    pg.addColorStop(1, '#c5ab81');
    ctx.fillStyle = pg;
    ctx.fillRect(0, 0, W, H);

    // 2. 传统朱丝栏/乌丝栏竖排经折外框与分栏线（自右向左书写！）
    const marginX = 22;
    const marginY = 20;
    const innerW = W - marginX * 2;
    const innerH = H - marginY * 2;

    ctx.strokeStyle = 'rgba(138, 62, 42, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(marginX, marginY, innerW, innerH);
    ctx.lineWidth = 0.7;
    ctx.strokeRect(marginX + 4, marginY + 4, innerW - 8, innerH - 8);

    const cols = 8; // 右起 7 列经文 + 最左 1 列题记钤印栏
    const colW = (innerW - 8) / cols;
    ctx.strokeStyle = 'rgba(138, 62, 42, 0.26)';
    for (let c = 1; c < cols; c++) {
      const x = marginX + 4 + c * colW;
      ctx.beginPath();
      ctx.moveTo(x, marginY + 4);
      ctx.lineTo(x, marginY + innerH - 4);
      ctx.stroke();
    }

    // 3. 逐格渲染：未写格为淡墨底帖，当前格高亮并实时落入上方手写笔迹，已写格保留居士真实手迹
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const cell of this.cells) {
      const isActive = cell.idx === this.activeIdx;
      const boxSize = Math.min(cell.w * 0.9, cell.h * 0.96);
      const scale = boxSize / this.padSize;
      const ox = cell.x - boxSize * 0.5;
      const oy = cell.y - boxSize * 0.5;

      // 当前正在临写格的暖金朱砂边框
      if (isActive) {
        ctx.save();
        ctx.fillStyle = 'rgba(250, 231, 186, 0.34)';
        ctx.strokeStyle = 'rgba(168, 68, 38, 0.62)';
        ctx.lineWidth = 1.3;
        ctx.fillRect(cell.x - cell.w * 0.44, cell.y - cell.h * 0.46, cell.w * 0.88, cell.h * 0.92);
        ctx.strokeRect(cell.x - cell.w * 0.44, cell.y - cell.h * 0.46, cell.w * 0.88, cell.h * 0.92);
        ctx.restore();
      }

      // 落字入卷瞬间的柔和暖金光晕
      if (cell.commitGlow > 0.01) {
        ctx.save();
        ctx.fillStyle = `rgba(214, 152, 68, ${(cell.commitGlow * 0.28).toFixed(3)})`;
        ctx.fillRect(cell.x - cell.w * 0.44, cell.y - cell.h * 0.46, cell.w * 0.88, cell.h * 0.92);
        ctx.restore();
      }

      const glyph = this._glyph(cell);
      const progress = this._strokeProgress(cell);
      if (glyph && (cell.inkedStrokes || progress)) {
        const size = boxSize * .8;
        drawBrushInk(ctx, glyph, cell.inkedStrokes, progress, cell.x - size / 2, cell.y - size / 2, size);
        continue;
      }

      const strokes = isActive && this.liveStrokes.length ? this.liveStrokes : cell.handStrokes;
      ctx.font = `400 32px ${this.fontCss}`;
      ctx.fillStyle = strokes?.length ? 'rgba(104, 76, 42, .10)' : 'rgba(104, 76, 42, .28)';
      ctx.fillText(cell.ch, cell.x, cell.y);

      if (strokes?.length) {
        this._drawStrokes(ctx, strokes, { scale, offsetX: ox, offsetY: oy, minWidth: 1.15 });
      }
    }

    // 最左栏：经品小字题记与朱砂钤印位
    const leftColX = marginX + 4 + colW * 0.5;
    ctx.fillStyle = 'rgba(92, 64, 36, 0.68)';
    ctx.font = `400 13px ${this.fontCss}`;
    const shortTag = this.chapterLabel.slice(0, 12);
    Array.from(shortTag).forEach((ch, i) => {
      ctx.fillText(ch, leftColX, marginY + 22 + i * 16);
    });

    if (this.sealText) {
      ctx.save();
      ctx.translate(leftColX - 15, marginY + innerH - 48);
      ctx.fillStyle = '#a83022';
      ctx.fillRect(0, 0, 30, 30);
      ctx.strokeStyle = '#f8e6df';
      ctx.lineWidth = 1;
      ctx.strokeRect(2, 2, 26, 26);
      ctx.fillStyle = '#f9ece6';
      ctx.font = '600 11px "Noto Serif SC", serif';
      ctx.fillText(this.sealText[0] || '印', 15, 10);
      ctx.fillText(this.sealText[1] || '记', 15, 22);
      ctx.restore();
    }
  }
}
