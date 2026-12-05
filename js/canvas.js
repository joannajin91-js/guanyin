/**
 * 视觉意境 Canvas 引擎（3D 立体空间景深 + 丁达尔圣光版）
 * 1. SanctuaryCanvas：丁达尔圣光光柱、分层景深金粉、低空香雾、袅袅香烟、礼拜佛光波纹与莲瓣雨
 * 2. PondCanvas：透视纵深七宝莲池、水波倒影、浮光莲灯（个人祈愿/已还愿 + 远方同修灯）
 */

export class SanctuaryCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.motes = [];
    this.smoke = [];
    this.petals = [];
    this.auraRings = [];
    this.rays = [];
    this.incenseLit = false;
    this.incenseColor = 'rgba(245, 214, 152, 0.45)';
    this.auraBoost = 0; // 0 ~ 1 during worship bow
    this.px = 0; // -1 ~ 1 parallax X
    this.py = 0; // -1 ~ 1 parallax Y
    this.targetPx = 0;
    this.targetPy = 0;
    this.running = false;
    this._raf = null;

    this.resize();
    this._initMotes();
    this._initRays();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = rect.width || 390;
    this.height = rect.height || 844;
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setParallax(nx, ny) {
    this.targetPx = Math.max(-1, Math.min(1, nx));
    this.targetPy = Math.max(-1, Math.min(1, ny));
  }

  _initMotes() {
    // 带 z 景深的金粉微尘（近大远小，视差层次分明）
    this.motes = Array.from({ length: 48 }, () => {
      const z = 0.25 + Math.random() * 0.85;
      return {
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        z,
        r: (0.6 + Math.random() * 1.7) * z,
        vx: (Math.random() - 0.5) * 0.16 * z,
        vy: (-0.14 - Math.random() * 0.34) * z,
        alpha: (0.18 + Math.random() * 0.55) * z,
        phase: Math.random() * Math.PI * 2,
      };
    });
  }

  _initRays() {
    // 7 道从观音圣光处洒落的丁达尔体积光柱
    this.rays = [
      { angle: -0.58, width: 0.13, speed: 0.22, phase: 0.4, baseAlpha: 0.065 },
      { angle: -0.34, width: 0.16, speed: 0.18, phase: 1.5, baseAlpha: 0.085 },
      { angle: -0.14, width: 0.11, speed: 0.26, phase: 2.3, baseAlpha: 0.075 },
      { angle: 0.02, width: 0.19, speed: 0.15, phase: 3.6, baseAlpha: 0.095 },
      { angle: 0.21, width: 0.12, speed: 0.24, phase: 4.8, baseAlpha: 0.075 },
      { angle: 0.40, width: 0.15, speed: 0.19, phase: 5.5, baseAlpha: 0.08 },
      { angle: 0.62, width: 0.12, speed: 0.21, phase: 0.9, baseAlpha: 0.06 },
    ];
  }

  setIncense(lit, smokeColor) {
    this.incenseLit = lit;
    if (smokeColor) this.incenseColor = smokeColor;
  }

  setAuraBoost(val) {
    this.auraBoost = Math.max(0, Math.min(1, val));
    if (val > 0.15 && Math.random() < 0.09) {
      this.auraRings.push({
        r: 36,
        maxR: this.width * 0.72,
        alpha: 0.36 + val * 0.24,
      });
    }
  }

  burstPetals(count = 32) {
    // 同步绽放两道神圣金光波纹
    this.auraRings.push({ r: 30, maxR: this.width * 0.9, alpha: 0.65 });
    setTimeout(() => {
      this.auraRings.push({ r: 24, maxR: this.width * 0.78, alpha: 0.48 });
    }, 220);

    for (let i = 0; i < count; i++) {
      this.petals.push({
        x: this.width * (0.08 + Math.random() * 0.84),
        y: -24 - Math.random() * 160,
        size: 5 + Math.random() * 7.5,
        vx: (Math.random() - 0.5) * 0.75,
        vy: 0.85 + Math.random() * 1.2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.045,
        sway: Math.random() * Math.PI * 2,
        alpha: 0.78 + Math.random() * 0.22,
        gold: Math.random() > 0.3,
      });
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
    ctx.clearRect(0, 0, this.width, this.height);

    // 平滑插值视差
    this.px += (this.targetPx - this.px) * 0.07;
    this.py += (this.targetPy - this.py) * 0.07;

    const haloX = this.width * 0.5 + this.px * 8;
    const haloY = this.height * 0.27 + this.py * 6;

    // 1. 丁达尔神圣体积光柱（使用 lighter 混合模式营造真实光感）
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const rayLen = this.height * 0.92;
    for (const ray of this.rays) {
      const sway = Math.sin(time * ray.speed + ray.phase) * 0.045;
      const a = ray.angle + sway + this.px * 0.05;
      const alpha =
        (ray.baseAlpha + Math.sin(time * 0.7 + ray.phase) * 0.025 + this.auraBoost * 0.09);

      const x1 = haloX + Math.sin(a - ray.width * 0.5) * rayLen;
      const y1 = haloY + Math.cos(a - ray.width * 0.5) * rayLen;
      const x2 = haloX + Math.sin(a + ray.width * 0.5) * rayLen;
      const y2 = haloY + Math.cos(a + ray.width * 0.5) * rayLen;

      const rg = ctx.createLinearGradient(haloX, haloY, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
      rg.addColorStop(0, `rgba(255, 234, 174, ${alpha * 1.4})`);
      rg.addColorStop(0.45, `rgba(236, 188, 96, ${alpha * 0.55})`);
      rg.addColorStop(1, 'rgba(236, 188, 96, 0)');

      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(haloX, haloY - 12);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
    }

    // 2. 观音佛光呼吸核心光晕
    const pulse = 0.11 + Math.sin(time * 1.2) * 0.035 + this.auraBoost * 0.34;
    const auraR = this.width * (0.46 + this.auraBoost * 0.24);
    const grad = ctx.createRadialGradient(haloX, haloY, 8, haloX, haloY, auraR);
    grad.addColorStop(0, `rgba(255, 240, 195, ${pulse})`);
    grad.addColorStop(0.38, `rgba(238, 185, 88, ${pulse * 0.48})`);
    grad.addColorStop(1, 'rgba(238, 185, 88, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // 3. 礼拜时扩散的神圣金环
    for (let i = this.auraRings.length - 1; i >= 0; i--) {
      const ring = this.auraRings[i];
      ring.r += 2.6;
      ring.alpha *= 0.965;
      if (ring.r > ring.maxR || ring.alpha < 0.015) {
        this.auraRings.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(haloX, haloY, ring.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 228, 158, ${ring.alpha})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    ctx.restore();

    // 4. 漂浮 3D 景深金粉微尘
    for (const m of this.motes) {
      m.x += m.vx + Math.sin(time * 0.8 + m.phase) * 0.14 * m.z;
      m.y += m.vy;
      if (m.y < -12) {
        m.y = this.height + 12;
        m.x = Math.random() * this.width;
      }
      if (m.x < -12) m.x = this.width + 12;
      if (m.x > this.width + 12) m.x = -12;

      const drawX = m.x + this.px * 18 * m.z;
      const drawY = m.y + this.py * 12 * m.z;
      const twinkle = 0.45 + 0.55 * Math.sin(time * 2.2 + m.phase);

      ctx.beginPath();
      ctx.arc(drawX, drawY, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 232, 174, ${m.alpha * twinkle})`;
      ctx.fill();
    }

    // 5. 大殿低空流动香雾（增强前景立体层次）
    const mistY = this.height * 0.72 + this.py * 10;
    for (let i = 0; i < 3; i++) {
      const mx = ((time * (10 + i * 4) + i * 160) % (this.width + 240)) - 120 + this.px * 22;
      const mg = ctx.createRadialGradient(mx, mistY + i * 22, 10, mx, mistY + i * 22, 145);
      mg.addColorStop(0, 'rgba(235, 204, 150, 0.055)');
      mg.addColorStop(1, 'rgba(235, 204, 150, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(mx, mistY + i * 22, 150, 44, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. 袅袅立体香烟（燃香后从铜炉处上升并受圣光照亮）
    if (this.incenseLit) {
      if (Math.random() < 0.52) {
        this.smoke.push({
          x: this.width * 0.5 + (Math.random() - 0.5) * 16 + this.px * 14,
          y: this.height * 0.665 + this.py * 8,
          r: 4 + Math.random() * 6,
          vx: (Math.random() - 0.5) * 0.16,
          vy: -0.6 - Math.random() * 0.48,
          life: 0,
          maxLife: 150 + Math.random() * 75,
          swayPhase: Math.random() * Math.PI * 2,
        });
      }
    }

    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const s = this.smoke[i];
      s.life++;
      if (s.life >= s.maxLife) {
        this.smoke.splice(i, 1);
        continue;
      }
      const p = s.life / s.maxLife;
      s.x += s.vx + Math.sin(time * 1.45 + s.swayPhase + p * 4.5) * (0.3 + p * 0.6);
      s.y += s.vy;
      const radius = s.r + p * 30;
      const alpha = Math.sin(p * Math.PI) * 0.28;

      const sg = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, radius);
      sg.addColorStop(0, `rgba(255, 232, 184, ${alpha})`);
      sg.addColorStop(0.5, `rgba(222, 202, 170, ${alpha * 0.45})`);
      sg.addColorStop(1, 'rgba(222, 202, 170, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(s.x, s.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. 金莲花瓣雨
    for (let i = this.petals.length - 1; i >= 0; i--) {
      const pt = this.petals[i];
      pt.x += pt.vx + Math.sin(time * 2 + pt.sway) * 0.48;
      pt.y += pt.vy;
      pt.rot += pt.vrot;
      if (pt.y > this.height + 30) {
        this.petals.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.beginPath();
      ctx.moveTo(0, -pt.size);
      ctx.quadraticCurveTo(pt.size * 0.72, 0, 0, pt.size);
      ctx.quadraticCurveTo(-pt.size * 0.72, 0, 0, -pt.size);
      ctx.fillStyle = pt.gold
        ? `rgba(252, 218, 140, ${pt.alpha})`
        : `rgba(250, 236, 220, ${pt.alpha * 0.92})`;
      ctx.fill();
      ctx.restore();
    }
  }
}

export class PondCanvas {
  constructor(canvas, onSelectLantern) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSelectLantern = onSelectLantern;
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.lanterns = [];
    this.ripples = [];
    this.stars = [];
    this.running = false;
    this._raf = null;

    this.resize();
    this._initStars();
    this._bindEvents();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = rect.width || 390;
    this.height = rect.height || 520;
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  _initStars() {
    this.stars = Array.from({ length: 34 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * (this.height * 0.34),
      r: 0.6 + Math.random() * 1.3,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  setLanterns(userWishes, communityWishes) {
    const existingMap = new Map(this.lanterns.map((l) => [l.id, l]));
    const next = [];

    communityWishes.forEach((cw, idx) => {
      const prev = existingMap.get(cw.id);
      const y = prev ? prev.y : this.height * (0.31 + (idx % 3) * 0.075);
      next.push({
        id: cw.id,
        type: 'community',
        data: cw,
        x: prev ? prev.x : this.width * (0.14 + ((idx * 0.19) % 0.74)),
        y,
        vx: (idx % 2 === 0 ? 1 : -1) * (0.055 + (idx % 3) * 0.02),
        phase: prev ? prev.phase : Math.random() * Math.PI * 2,
        scale: 0.62 + ((y / this.height) - 0.3) * 0.35,
        fulfilled: false,
      });
    });

    userWishes.forEach((uw, idx) => {
      const prev = existingMap.get(uw.id);
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const y = prev ? prev.y : Math.min(this.height * 0.84, this.height * (0.52 + row * 0.12));
      const depthScale = 0.85 + ((y / this.height) - 0.45) * 0.7;
      next.push({
        id: uw.id,
        type: 'user',
        data: uw,
        x: prev ? prev.x : this.width * (0.22 + col * 0.28 + (Math.random() - 0.5) * 0.08),
        y,
        vx: (idx % 2 === 0 ? 1 : -1) * 0.075,
        phase: prev ? prev.phase : Math.random() * Math.PI * 2,
        scale: (uw.fulfilled ? 1.18 : 1.0) * depthScale,
        fulfilled: Boolean(uw.fulfilled),
      });
    });

    this.lanterns = next;
  }

  addRipple(x, y, gold = true) {
    this.ripples.push({
      x: x ?? this.width * 0.5,
      y: y ?? this.height * 0.65,
      r: 8,
      maxR: 74,
      alpha: 0.68,
      gold,
    });
  }

  _bindEvents() {
    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      this.addRipple(x, y, true);

      let hit = null;
      let minDist = 38;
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
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. 深黛夜空到七宝莲池水面透视渐变
    const bg = ctx.createLinearGradient(0, 0, 0, this.height);
    bg.addColorStop(0, '#070a15');
    bg.addColorStop(0.24, '#111932');
    bg.addColorStop(0.28, '#1a223b');
    bg.addColorStop(0.58, '#0b1426');
    bg.addColorStop(1, '#060a14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. 夜空星辉与圆月光晕
    for (const s of this.stars) {
      const tw = 0.4 + 0.6 * Math.sin(time * 1.8 + s.phase);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(248, 224, 168, ${0.46 * tw})`;
      ctx.fill();
    }

    const moonX = this.width * 0.5;
    const moonY = this.height * 0.14;
    const mg = ctx.createRadialGradient(moonX, moonY, 4, moonX, moonY, 82);
    mg.addColorStop(0, 'rgba(255, 240, 200, 0.42)');
    mg.addColorStop(0.35, 'rgba(229, 188, 111, 0.15)');
    mg.addColorStop(1, 'rgba(229, 188, 111, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 82, 0, Math.PI * 2);
    ctx.fill();

    // 远山剪影（增强地平线空间纵深）
    const horizonY = this.height * 0.27;
    ctx.fillStyle = 'rgba(11, 16, 32, 0.85)';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.quadraticCurveTo(this.width * 0.2, horizonY - 26, this.width * 0.42, horizonY - 8);
    ctx.quadraticCurveTo(this.width * 0.66, horizonY - 34, this.width, horizonY - 6);
    ctx.lineTo(this.width, horizonY + 8);
    ctx.lineTo(0, horizonY + 8);
    ctx.closePath();
    ctx.fill();

    // 透视水面月光金波
    ctx.strokeStyle = 'rgba(240, 202, 128, 0.11)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 12; i++) {
      const p = i / 11;
      const y = horizonY + 12 + p * p * (this.height - horizonY - 24);
      const w = 36 + p * 190;
      const offset = Math.sin(time * 0.9 + i * 0.8) * (10 + p * 12);
      ctx.beginPath();
      ctx.moveTo(moonX - w * 0.5 + offset, y);
      ctx.lineTo(moonX + w * 0.5 + offset, y);
      ctx.stroke();
    }

    // 3. 水波涟漪
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += 0.95;
      rp.alpha *= 0.965;
      if (rp.r > rp.maxR || rp.alpha < 0.02) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.38, 0, 0, Math.PI * 2);
      ctx.strokeStyle = rp.gold
        ? `rgba(246, 212, 134, ${rp.alpha})`
        : `rgba(148, 210, 202, ${rp.alpha})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // 4. 漂浮莲灯（按纵深 y 排序）
    const sorted = [...this.lanterns].sort((a, b) => a.y - b.y);
    for (const l of sorted) {
      l.x += l.vx;
      if (l.x < 34) {
        l.x = 34;
        l.vx = Math.abs(l.vx);
      } else if (l.x > this.width - 34) {
        l.x = this.width - 34;
        l.vx = -Math.abs(l.vx);
      }
      const bobY = l.y + Math.sin(time * 1.4 + l.phase) * 2.8;
      this._drawLotusLantern(ctx, l.x, bobY, l.scale, l.type, l.fulfilled, time + l.phase);
    }
  }

  _drawLotusLantern(ctx, x, y, scale, type, fulfilled, t) {
    const flicker = 0.88 + 0.12 * Math.sin(t * 3.1);
    const r = 18 * scale;

    // 立体拉长水面倒影光柱
    const refl = ctx.createRadialGradient(x, y + r * 0.8, 2, x, y + r * 1.1, r * 2.5);
    if (fulfilled) {
      refl.addColorStop(0, `rgba(255, 224, 134, ${0.46 * flicker})`);
      refl.addColorStop(1, 'rgba(255, 200, 90, 0)');
    } else if (type === 'user') {
      refl.addColorStop(0, `rgba(246, 186, 102, ${0.38 * flicker})`);
      refl.addColorStop(1, 'rgba(246, 186, 102, 0)');
    } else {
      refl.addColorStop(0, `rgba(165, 218, 210, ${0.24 * flicker})`);
      refl.addColorStop(1, 'rgba(165, 218, 210, 0)');
    }
    ctx.fillStyle = refl;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.8, r * 2.2, r * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y);

    // 荷叶底座
    ctx.beginPath();
    ctx.ellipse(0, r * 0.34, r * 0.94, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(24, 68, 64, 0.88)';
    ctx.fill();

    // 莲花瓣
    const petalColor = fulfilled
      ? 'rgba(255, 228, 146, 0.96)'
      : type === 'user'
        ? 'rgba(250, 214, 168, 0.94)'
        : 'rgba(220, 232, 230, 0.74)';

    const angles = [-0.75, -0.35, 0, 0.35, 0.75];
    angles.forEach((a) => {
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, r * 0.25);
      ctx.quadraticCurveTo(r * 0.35, -r * 0.16, 0, -r * 0.74);
      ctx.quadraticCurveTo(-r * 0.35, -r * 0.16, 0, r * 0.25);
      ctx.fillStyle = petalColor;
      ctx.fill();
      ctx.strokeStyle = 'rgba(180, 130, 52, 0.45)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.restore();
    });

    // 莲心烛火
    const flameGrad = ctx.createRadialGradient(0, -r * 0.18, 1, 0, -r * 0.18, r * 0.6);
    flameGrad.addColorStop(0, '#fffbe8');
    flameGrad.addColorStop(0.45, fulfilled ? '#ffd36b' : '#ffb85c');
    flameGrad.addColorStop(1, 'rgba(255, 180, 75, 0)');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.arc(0, -r * 0.18, r * 0.6 * flicker, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
