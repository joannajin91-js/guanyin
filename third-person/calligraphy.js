import { medians } from './strokes.js';

const size = 256;
const storageKey = 'guanzizai-third-person-calligraphy-v2';
const mainStateKey = 'guanyin_sanctuary_state_v1';

function syncWallToMainCollection(wallIndex, lines) {
  try {
    const raw = localStorage.getItem(mainStateKey);
    if (!raw) return;
    const state = JSON.parse(raw);
    state.copies = Array.isArray(state.copies) ? state.copies : [];
    const id = `tp_mural_${wallIndex}`;
    if (!state.copies.some((c) => c.id === id)) {
      const d = new Date();
      state.copies.unshift({
        id,
        verse: `《普门品》三面经壁 · ${titles[wallIndex]}：${lines.join('，')}`,
        date: `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`,
      });
      localStorage.setItem(mainStateKey, JSON.stringify(state));
    }
  } catch {}
}
const textLines = [
  ['真觀清淨觀', '廣大智慧觀'],
  ['悲觀及慈觀', '常願常瞻仰'],
  ['無垢清淨光', '慧日破諸闇'],
];
const titles = ['第一壁', '第二壁', '第三壁'];
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const interpolate = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export function prepareStroke(points) {
  const projected = points.map(([x, y]) => [22 + x * 212 / 1024, 22 + (900 - y) * 212 / 1024]);
  const distances = [0];
  for (let i = 1; i < projected.length; i += 1) {
    distances.push(distances.at(-1) + distance(projected[i - 1], projected[i]));
  }

  const length = distances.at(-1);
  const steps = Math.max(1, Math.ceil(length / 9));
  const checkpoints = [projected[0]];
  let segment = 1;
  for (let step = 1; step < steps; step += 1) {
    const offset = length * step / steps;
    while (distances[segment] < offset) segment += 1;
    const span = distances[segment] - distances[segment - 1];
    checkpoints.push(interpolate(projected[segment - 1], projected[segment], (offset - distances[segment - 1]) / span));
  }
  checkpoints.push(projected.at(-1));
  return { projected, checkpoints, length, radius: clamp(length * .19, 7, 15), dot: length < 9 };
}

export function beginTrace(stroke, at, forgiving = true) {
  // 仪式感优先：纸面任意位置落笔即可顺势起笔，无需严苛对准起点圆圈
  return { stroke, index: 1, previous: at, start: at, travel: 0, forgiving };
}

export function advanceTrace(trace, at) {
  const { checkpoints, length: strokeLen } = trace.stroke;
  const stepLen = distance(trace.previous, at);
  trace.travel += stepLen;

  // 1. 随行笔位移自然推进墨迹（无需紧贴虚线，只要顺势运笔即流畅出墨）
  const targetLen = Math.max(16, strokeLen * 0.62);
  const progressRatio = clamp(trace.travel / targetLen, 0, 1);
  const travelIndex = Math.max(1, Math.min(checkpoints.length, Math.round(1 + progressRatio * (checkpoints.length - 1))));
  if (travelIndex > trace.index) {
    trace.index = travelIndex;
  }

  // 2. 若指针贴近笔画后段检查点，也同步吸附推进
  const pathRadius = 38;
  for (let i = trace.index; i < checkpoints.length; i += 1) {
    if (distance(at, checkpoints[i]) <= pathRadius) {
      trace.index = i + 1;
    }
  }
  trace.previous = at;
}

export function finishesTrace(trace, at) {
  if (!trace) return false;
  const { checkpoints, dot, length } = trace.stroke;
  advanceTrace(trace, at);

  // 短点或短画：轻点或轻划即成
  if (dot || length < 22) return true;

  // 常规笔画：只要有明显运笔滑动（约 8~24px）或已推进过半，即落笔成书
  const minTravel = clamp(length * 0.25, 8, 24);
  return trace.travel >= minTravel || trace.index >= Math.ceil(checkpoints.length * 0.5);
}

const walls = textLines.map((lines) => {
  let total = 0;
  const glyphs = [...lines.join('')].map((character) => {
    const strokes = medians[character].map(prepareStroke);
    const start = total;
    total += strokes.length;
    return { character, strokes, start, end: total };
  });
  return { glyphs, total };
});

function readProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return walls.map((wall, index) => {
      const count = saved?.[index];
      return Number.isInteger(count) ? clamp(count, 0, wall.total) : 0;
    });
  } catch {
    return walls.map(() => 0);
  }
}

function buildColumns(wall, count, preview = false) {
  const columns = document.createElement('span');
  columns.className = 'brush-columns';
  for (let offset = 0; offset < wall.glyphs.length; offset += 5) {
    const column = document.createElement('span');
    column.className = 'brush-column';
    for (const glyph of wall.glyphs.slice(offset, offset + 5)) {
      const span = document.createElement('span');
      span.className = 'brush-glyph';
      const done = count >= glyph.end;
      if (!preview || done) span.textContent = glyph.character;
      span.dataset.state = done ? 'done' : count >= glyph.start ? 'current' : 'waiting';
      column.append(span);
    }
    columns.append(column);
  }
  return columns;
}

function smoothPolyline(points, subdivisions = 4) {
  if (points.length < 3) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p0 = i === 1 ? points[0] : [(points[i - 1][0] + points[i][0]) * 0.5, (points[i - 1][1] + points[i][1]) * 0.5];
    const p1 = points[i];
    const p2 = i === points.length - 2
      ? points[points.length - 1]
      : [(points[i][0] + points[i + 1][0]) * 0.5, (points[i][1] + points[i + 1][1]) * 0.5];
    for (let s = 1; s <= subdivisions; s++) {
      const t = s / subdivisions;
      const mt = 1 - t;
      out.push([
        mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0],
        mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1],
      ]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/**
 * 真实毛笔提按笔锋渲染：起笔顿锋 -> 行笔微提 -> 转折顿挫 -> 收笔出锋/回锋
 */
function drawBrushRibbon(ctx, rawPoints, end = rawPoints.length, {
  color = '#21160d',
  baseWidth = 7.4,
  isDot = false,
} = {}) {
  const sliced = rawPoints.slice(0, end);
  if (sliced.length < 2) {
    if (sliced.length === 1) {
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sliced[0][0], sliced[0][1], baseWidth * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  const pts = smoothPolyline(sliced, 4);
  const segLens = [0];
  for (let i = 1; i < pts.length; i++) {
    segLens.push(segLens[i - 1] + distance(pts[i - 1], pts[i]));
  }
  const totalLen = Math.max(1, segLens[segLens.length - 1]);

  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(28, 17, 9, 0.22)';
  ctx.shadowBlur = 1.4;

  for (let i = 1; i < pts.length; i++) {
    const t = segLens[i] / totalLen;
    let widthFactor;
    if (isDot || totalLen < 18) {
      // 点画：轻起渐按、丰润收笔
      widthFactor = 0.55 + Math.sin(t * Math.PI * 0.85) * 0.72;
    } else if (t < 0.14) {
      // 起笔藏锋顿笔
      const u = t / 0.14;
      widthFactor = 0.82 + Math.sin(u * Math.PI * 0.65) * 0.48;
    } else if (t < 0.78) {
      // 行笔中段轻提，筋骨挺拔
      const u = (t - 0.14) / 0.64;
      widthFactor = 1.12 - Math.sin(u * Math.PI) * 0.34;
    } else {
      // 收笔出锋自然收尖
      const u = (t - 0.78) / 0.22;
      widthFactor = Math.max(0.24, 1.06 * (1 - u * 0.76));
    }

    ctx.lineWidth = Math.max(1.6, baseWidth * widthFactor);
    ctx.beginPath();
    ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
    ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
  ctx.restore();
}

function path(ctx, points, end = points.length) {
  if (end < 1) return;
  const pts = smoothPolyline(points.slice(0, end), 3);
  ctx.beginPath();
  ctx.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]);
  ctx.stroke();
}

export class MuralStudio {
  constructor(onLeave) {
    this.onLeave = onLeave;
    this.progress = readProgress();
    this.index = 0;
    this.trace = null;
    this.pointer = null;
    this.saved = true;
    const ids = ['journey', 'writer', 'wallGallery', 'galleryHint', 'exitStudio', 'muralTitle', 'scriptWall',
      'mural', 'ink', 'traceCount', 'inkStatus', 'guideToggle', 'undoInk', 'resetWallInk'];
    this.el = Object.fromEntries(ids.map((id) => [id, document.getElementById(id)]));
    this.el.exitStudio.addEventListener('click', () => this.goBack());
    document.querySelectorAll('[data-mural]').forEach((button) => {
      button.addEventListener('click', () => this.openMural(Number(button.dataset.mural), this.el.wallGallery.contains(button)));
    });
    this.bindWallSwipe();
    this.el.guideToggle.addEventListener('click', () => {
      const visible = this.el.guideToggle.getAttribute('aria-pressed') !== 'true';
      this.el.guideToggle.setAttribute('aria-pressed', String(visible));
      this.el.scriptWall.dataset.guides = visible;
    });
    this.el.undoInk.addEventListener('click', () => {
      if (!this.progress[this.index]) return;
      this.cancel();
      this.progress[this.index] -= 1;
      this.save();
      this.render();
    });
    if (this.el.resetWallInk) {
      this.el.resetWallInk.addEventListener('click', () => {
        this.cancel();
        this.progress[this.index] = 0;
        this.save();
        this.render();
      });
    }

    const canvas = this.el.ink;
    this.ctx = canvas.getContext('2d');
    this.ctx.setTransform(2, 0, 0, 2, 0, 0);
    canvas.addEventListener('pointerdown', (event) => this.start(event));
    canvas.addEventListener('pointermove', (event) => this.move(event));
    canvas.addEventListener('pointerup', (event) => this.finish(event));
    for (const type of ['pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(type, (event) => {
        if (event.pointerId === this.pointer) {
          this.cancel();
          this.draw();
        }
      });
    }
  }

  isMobileLayout() {
    return this.el.journey.matches('.portrait-layout, .mobile-preview') || matchMedia('(max-width: 640px)').matches;
  }

  bindWallSwipe() {
    const wallText = this.el.scriptWall;
    let start = null;
    wallText.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0 || this.trace || !this.isMobileLayout()) {
        start = null;
        return;
      }
      start = { id: event.pointerId, x: event.clientX, y: event.clientY };
      wallText.setPointerCapture(event.pointerId);
    });
    wallText.addEventListener('pointerup', (event) => {
      if (event.pointerId !== start?.id) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      start = null;
      if (this.trace || Math.abs(dx) < Math.max(42, Math.abs(dy) * 1.5)) return;
      const next = clamp(this.index + (dx < 0 ? 1 : -1), 0, walls.length - 1);
      if (next !== this.index) this.openMural(next, false);
    });
    for (const type of ['pointercancel', 'lostpointercapture']) {
      wallText.addEventListener(type, (event) => {
        if (event.pointerId === start?.id) start = null;
      });
    }
  }

  get count() { return this.progress[this.index]; }
  get wall() { return walls[this.index]; }

  save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(this.progress));
      this.saved = true;
    } catch {
      this.saved = false;
    }
  }

  goBack() {
    if (this.el.writer.hidden) this.onLeave();
    else this.showGallery();
  }

  showGallery() {
    this.cancel();
    const { journey, writer, wallGallery, galleryHint, muralTitle, exitStudio } = this.el;
    journey.dataset.wallView = 'gallery';
    writer.hidden = true;
    wallGallery.hidden = false;
    galleryHint.hidden = false;
    muralTitle.textContent = '三面经壁';
    exitStudio.textContent = '回到石庭';
    wallGallery.querySelectorAll('.wall-ink').forEach((surface, index) => {
      surface.replaceChildren(buildColumns(walls[index], this.progress[index], true));
    });
    exitStudio.focus({ preventScroll: true });
  }

  openMural(index, fromGallery) {
    this.cancel();
    this.index = index;
    const { journey, writer, wallGallery, galleryHint, muralTitle, exitStudio } = this.el;
    journey.dataset.wallView = 'writer';
    writer.hidden = false;
    wallGallery.hidden = true;
    galleryHint.hidden = true;
    muralTitle.textContent = titles[index];
    exitStudio.textContent = '退看经壁';
    writer.querySelectorAll('[data-mural]').forEach((button) => {
      button.setAttribute('aria-pressed', String(Number(button.dataset.mural) === index));
    });
    this.render();
    if (fromGallery) writer.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  }

  render() {
    const { scriptWall, traceCount, inkStatus, undoInk, mural } = this.el;
    const { glyphs } = this.wall;
    scriptWall.replaceChildren(buildColumns(this.wall, this.count));
    const wordIndex = glyphs.findIndex((glyph) => this.count < glyph.end);
    this.glyph = glyphs[wordIndex];
    this.strokeIndex = this.glyph ? this.count - this.glyph.start : 0;
    this.active = this.glyph?.strokes[this.strokeIndex];
    mural.dataset.complete = String(!this.glyph);
    undoInk.disabled = !this.count;
    if (this.el.resetWallInk) {
      this.el.resetWallInk.hidden = Boolean(this.glyph);
    }
    if (!this.glyph) {
      syncWallToMainCollection(this.index, textLines[this.index]);
    }
    traceCount.textContent = this.glyph
      ? `「${this.glyph.character}」 · 第 ${this.strokeIndex + 1} / ${this.glyph.strokes.length} 笔`
      : `全壁 ${glyphs.length} 字已完成（已收入主道场藏经匣）`;
    inkStatus.textContent = this.saved
      ? this.glyph ? '在纸面轻滑运笔，随心临写即可落笔成书。' : '这一壁已写完，可以退看经壁。'
      : '本机存储暂不可用，请保留此页面。';
    if (this.active) this.moveBrush(this.active.checkpoints[0], true);
    this.draw();
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, size, size);
    if (!this.glyph) {
      ctx.fillStyle = '#6c4f2d';
      ctx.textAlign = 'center';
      ctx.font = '20px "Mural Brush", "LXGW WenKai TC", "Kaiti TC", serif';
      ctx.fillText('墨迹已落在壁上', 128, 134);
      return;
    }

    // 1. 铺陈真迹手写楷书淡墨底帖（替代生硬折线骨架，尽显书法间架结构与美学神韵）
    ctx.save();
    ctx.fillStyle = 'rgba(92, 64, 34, 0.16)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '202px "Mural Brush", "LXGW WenKai TC", "Kaiti TC", "STKaiti", serif';
    ctx.fillText(this.glyph.character, size * 0.5, size * 0.515);
    ctx.restore();

    // 2. 已完成笔画：真实松烟浓墨提按笔锋
    this.glyph.strokes.forEach((stroke, i) => {
      if (i < this.strokeIndex) {
        drawBrushRibbon(ctx, stroke.projected, stroke.projected.length, {
          color: '#22160c',
          baseWidth: 7.8,
          isDot: stroke.dot,
        });
      }
    });

    // 3. 当前笔画雅致朱砂描红细虚线引导
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([3.5, 4.5]);
    ctx.strokeStyle = 'rgba(164, 72, 38, 0.56)';
    ctx.lineWidth = 1.9;
    path(ctx, this.active.projected);
    ctx.restore();

    // 4. 正在书写中的湿墨笔锋
    if (this.trace?.index > 1) {
      drawBrushRibbon(ctx, this.active.checkpoints, this.trace.index, {
        color: '#342113',
        baseWidth: 7.8,
        isDot: this.active.dot,
      });
    }

    // 5. 精致朱金起笔点（替代厚重粗框黄圆）
    if (!this.trace) {
      const [sx, sy] = this.active.checkpoints[0];
      ctx.save();
      ctx.strokeStyle = 'rgba(164, 72, 38, 0.32)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(sx, sy, 7.2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#efd08a';
      ctx.strokeStyle = '#9c3e22';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  point(event) {
    const bounds = this.el.ink.getBoundingClientRect();
    return [(event.clientX - bounds.left) * size / bounds.width,
      (event.clientY - bounds.top) * size / bounds.height];
  }

  moveBrush(at, idle = false) {
    const [x, y] = idle ? [Math.min(at[0] + 27, 175), Math.min(at[1] + 83, 171)] : at;
    this.el.mural.style.setProperty('--brush-x', `${x / size * 100}%`);
    this.el.mural.style.setProperty('--brush-y', `${y / size * 100}%`);
  }

  cancel() {
    const pointer = this.pointer;
    this.trace = null;
    this.pointer = null;
    this.el.mural.removeAttribute('data-tracing');
    if (pointer !== null && this.el.ink.hasPointerCapture(pointer)) this.el.ink.releasePointerCapture(pointer);
  }

  start(event) {
    if (!this.active || this.trace || !event.isPrimary || event.button !== 0) return;
    const point = this.point(event);
    this.moveBrush(point);
    this.trace = beginTrace(this.active, point, true);
    this.pointer = event.pointerId;
    this.el.mural.setAttribute('data-tracing', '');
    this.el.inkStatus.textContent = '墨随心动，运笔即成。';
    this.el.ink.setPointerCapture(event.pointerId);
    this.draw();
  }

  move(event) {
    if (!this.active || (this.trace && this.pointer !== event.pointerId)) return;
    const point = this.point(event);
    this.moveBrush(point);
    if (this.trace) {
      advanceTrace(this.trace, point);
      this.draw();
    }
  }

  finish(event) {
    if (this.pointer !== event.pointerId) return;
    const success = finishesTrace(this.trace, this.point(event));
    this.cancel();
    if (!success) {
      this.el.inkStatus.textContent = '轻滑一笔，即可落笔成书。';
      this.draw();
      return;
    }

    this.progress[this.index] += 1;
    this.save();
    this.render();
  }
}
