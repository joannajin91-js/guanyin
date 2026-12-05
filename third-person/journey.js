import { scatterBowGold } from '../js/bow-gold.js?v=6';
import { MuralStudio } from './calligraphy.js?v=4';

const byId = (id) => document.getElementById(id);
const journey = byId('journey');
const view = byId('view');
const landscape = byId('landscape');
const dragGuide = byId('dragGuide');
const avatar = byId('avatar');
const interact = byId('interact');
const studio = byId('studio');
const viewportModeBtn = byId('viewportModeBtn');
const tpMuteBtn = byId('tpMuteBtn');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const MUTE_STORAGE_KEY = 'guanyin_sanctuary_muted_v1';
const MAIN_STATE_KEY = 'guanyin_sanctuary_state_v1';
const portraitViewport = matchMedia('(orientation: portrait)');
const smallViewport = matchMedia('(max-width: 640px)');
const dragDeadZone = 5;
const dragRadius = 42;
const imageRatio = 1672 / 941;

function readMainUserName() {
  try {
    const raw = localStorage.getItem(MAIN_STATE_KEY);
    return raw ? JSON.parse(raw)?.user?.name || '' : '';
  } catch {
    return '';
  }
}

function recordMainWorship() {
  try {
    const raw = localStorage.getItem(MAIN_STATE_KEY);
    if (!raw) return;
    const state = JSON.parse(raw);
    state.stats = state.stats || {};
    state.stats.worships = (state.stats.worships || 0) + 1;
    localStorage.setItem(MAIN_STATE_KEY, JSON.stringify(state));
  } catch {}
}

// 观音龛礼佛站位落在圣像与香炉右前方（x: 0.40, y: 0.78），侧身面向左前方观音合十深拜，100% 零遮挡
const destinations = {
  shrine: { x: .40, y: .78, name: '观音龛', action: '合十礼佛' },
  walls: { x: .86, y: .72, name: '抄经壁', action: '执笔抄经' },
};
const directions = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};
const directionByKey = {
  arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
  arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
};

const entranceX = .53;
const player = { x: entranceX, y: .91 };
const movement = new Map();
let goal = null;
let sceneDrag = null;
let suppressSceneClick = false;
let frame = 0;
let lastTime = 0;
let bowing = false;
let bows = 0;
let currentDestination = null;
let bowTimers = [];
let chimeCtx = null;

// 第三人称空间环境音（石庭开阔鸟鸣松风 ↔ 抄经壁隔窗静谧书斋声场，与主道场共享静音记忆）
const tpAudio = {
  muted: (() => { try { return localStorage.getItem(MUTE_STORAGE_KEY) === '1'; } catch { return false; } })(),
  started: false,
  birds: null,
  windGain: null,
  windFilter: null,
  zenTimer: null,
  mode: 'walk',
  start() {
    if (this.started) return;
    this.started = true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx && !chimeCtx) chimeCtx = new AudioCtx();
      if (chimeCtx && chimeCtx.state === 'suspended') chimeCtx.resume().catch(() => {});
      this.birds = new Audio('../assets/audio/mountain_birds_ambience.ogg');
      this.birds.loop = true;
      this.birds.volume = 0;
      this.birds.play().catch(() => {});

      if (chimeCtx) {
        const bufLen = chimeCtx.sampleRate * 4;
        const buf = chimeCtx.createBuffer(1, bufLen, chimeCtx.sampleRate);
        const d = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < bufLen; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + w * 0.029;
          b1 = 0.985 * b1 + w * 0.032;
          b2 = 0.950 * b2 + w * 0.048;
          d[i] = (b0 + b1 + b2) * 0.42;
        }
        const src = chimeCtx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const f = chimeCtx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 300;
        const g = chimeCtx.createGain();
        g.gain.value = 0.0001;
        src.connect(f);
        f.connect(g);
        g.connect(chimeCtx.destination);
        src.start();
        this.windFilter = f;
        this.windGain = g;
      }

      clearInterval(this.zenTimer);
      this.zenTimer = setInterval(() => {
        if (this.muted || document.hidden || !chimeCtx) return;
        const notes = this.mode === 'write'
          ? [196.0, 220.0, 261.63, 293.66, 329.63]
          : [261.63, 293.66, 329.63, 392.0, 440.0];
        const freq = notes[Math.floor(Math.random() * notes.length)];
        const now = chimeCtx.currentTime;
        const osc = chimeCtx.createOscillator();
        const g = chimeCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0004, now);
        g.gain.linearRampToValueAtTime(this.mode === 'write' ? 0.022 : 0.018, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0003, now + 4.2);
        osc.connect(g);
        g.connect(chimeCtx.destination);
        osc.start(now);
        osc.stop(now + 4.3);
      }, 7800);
      this.applyMix();
    } catch {}
  },
  applyMix() {
    if (tpMuteBtn) {
      tpMuteBtn.textContent = this.muted ? '禅音 · 关' : '禅音 · 开';
      tpMuteBtn.setAttribute('aria-pressed', String(!this.muted));
    }
    if (!this.started) return;
    const isWrite = this.mode === 'write';
    const targetBirds = this.muted ? 0 : (isWrite ? 0.04 : 0.14);
    const targetWind = this.muted ? 0.0001 : (isWrite ? 0.016 : 0.036);
    const targetFreq = isWrite ? 180 : 320;
    if (this.birds) this.birds.volume = targetBirds;
    if (chimeCtx && this.windGain) {
      const now = chimeCtx.currentTime;
      this.windGain.gain.cancelScheduledValues(now);
      this.windGain.gain.linearRampToValueAtTime(targetWind, now + 1.2);
    }
    if (chimeCtx && this.windFilter) {
      const now = chimeCtx.currentTime;
      this.windFilter.frequency.cancelScheduledValues(now);
      this.windFilter.frequency.linearRampToValueAtTime(targetFreq, now + 1.2);
    }
  },
  setMode(mode) {
    this.mode = mode;
    this.applyMix();
  },
  toggleMute() {
    this.muted = !this.muted;
    try { localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? '1' : '0'); } catch {}
    if (!this.muted && !this.started) this.start();
    this.applyMix();
  },
};

tpAudio.applyMix();
if (tpMuteBtn) tpMuteBtn.addEventListener('click', () => tpAudio.toggleMute());
const unlockTpAudio = () => {
  tpAudio.start();
  window.removeEventListener('pointerdown', unlockTpAudio);
  window.removeEventListener('keydown', unlockTpAudio);
};
window.addEventListener('pointerdown', unlockTpAudio);
window.addEventListener('keydown', unlockTpAudio);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (tpAudio.birds) try { tpAudio.birds.pause(); } catch {}
    if (chimeCtx && chimeCtx.state === 'running') chimeCtx.suspend().catch(() => {});
  } else if (!tpAudio.muted) {
    if (chimeCtx && chimeCtx.state === 'suspended') chimeCtx.resume().catch(() => {});
    if (tpAudio.started && tpAudio.birds && tpAudio.birds.paused) tpAudio.birds.play().catch(() => {});
  }
});

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function playSoftTempleChime() {
  if (tpAudio.muted) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!chimeCtx) chimeCtx = new AudioCtx();
    if (chimeCtx.state === 'suspended') chimeCtx.resume().catch(() => {});
    const now = chimeCtx.currentTime;
    const master = chimeCtx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.exponentialRampToValueAtTime(0.14, now + 0.04);
    master.gain.exponentialRampToValueAtTime(0.0008, now + 3.2);
    master.connect(chimeCtx.destination);
    [256, 513.5, 768].forEach((freq, i) => {
      const osc = chimeCtx.createOscillator();
      const g = chimeCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.value = [0.6, 0.25, 0.12][i];
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 3.3);
    });
  } catch {}
}

function renderWorld() {
  const { clientWidth: w, clientHeight: h } = view;
  if (!w || !h) return;
  const isPortrait = journey.matches('.portrait-layout, .mobile-preview');
  const artWidth = Math.max(w, h * imageRatio);
  const artHeight = artWidth / imageRatio;

  // 入庭时偏向观音龛，离开入口后镜头逐步回到行者身上。
  const entranceWeight = clamp(1 - Math.abs(player.x - entranceX) / .22, 0, 1);
  const entranceOffset = Math.min(artWidth * .118, w * .36) * entranceWeight;
  const focusX = player.x * artWidth - (isPortrait ? entranceOffset : 0);
  const cameraX = clamp(focusX - w / 2, 0, Math.max(0, artWidth - w));
  const cameraY = clamp((artHeight - h) * (isPortrait ? .58 : .72), 0, Math.max(0, artHeight - h));

  landscape.style.width = `${artWidth}px`;
  landscape.style.height = `${artHeight}px`;
  landscape.style.transform = `translate3d(${-cameraX}px,${-cameraY}px,0)`;

  const maxAvatarH = isPortrait ? Math.min(h * .29, w * .55) : h * .42;
  const height = Math.min(maxAvatarH, artHeight * (.12 + (player.y - .59) * .64));
  avatar.style.left = `${player.x * 100}%`;
  avatar.style.top = `${player.y * 100}%`;
  avatar.style.width = `${height * .68}px`;
  avatar.style.height = `${height}px`;

  const near = Object.entries(destinations).find(([, target]) =>
    Math.abs(target.x - player.x) < .068 && Math.abs(target.y - player.y) < .098);
  const next = near?.[0] ?? null;
  if (next !== currentDestination) {
    currentDestination = next;
    refreshDestination();
  }
}

function refreshDestination() {
  const destination = destinations[currentDestination];
  interact.hidden = !destination;
  interact.disabled = bowing;
  if (destination) interact.textContent = destination.action;
  const hint = byId('walkHint');
  if (!bowing) {
    hint.textContent = destination
      ? `已至${destination.name}，可点击「${destination.action}」。`
      : isCompactView()
        ? '按住场景拖动行者，松手即停。也可轻点地面前往。'
        : '从石庭走近观音龛或抄经壁。';
  }
}

function animateWorld(now) {
  frame = 0;
  if (journey.dataset.mode !== 'walk' || bowing) return;
  const seconds = lastTime ? Math.min(.05, (now - lastTime) / 1000) : 1 / 60;
  lastTime = now;
  let dx = 0;
  let dy = 0;
  for (const direction of new Set(movement.values())) {
    dx += directions[direction][0];
    dy += directions[direction][1];
  }
  let moving = false;
  if (sceneDrag?.active) {
    // 平滑插值跟随手指滑动方向，起步、转向柔和跟手
    const blend = Math.min(1, seconds * 16);
    sceneDrag.smoothDx += (sceneDrag.dx - sceneDrag.smoothDx) * blend;
    sceneDrag.smoothDy += (sceneDrag.dy - sceneDrag.smoothDy) * blend;
    dx = sceneDrag.smoothDx;
    dy = sceneDrag.smoothDy;
    player.x = clamp(player.x + dx * seconds * .52 / imageRatio, .12, .88);
    player.y = clamp(player.y + dy * seconds * .46, .62, .95);
    moving = Math.hypot(dx, dy) > 0.02;
  } else if (dx || dy) {
    const length = Math.hypot(dx, dy);
    player.x = clamp(player.x + dx / length * seconds * .35, .12, .88);
    player.y = clamp(player.y + dy / length * seconds * .32, .62, .95);
    moving = true;
  } else if (goal) {
    dx = goal.x - player.x;
    dy = goal.y - player.y;
    const distance = Math.hypot(dx, dy);
    const step = seconds * .48;
    if (distance <= step) {
      Object.assign(player, { x: goal.x, y: goal.y });
      goal = null;
    } else {
      player.x += dx / distance * step;
      player.y += dy / distance * step;
      moving = true;
    }
  }

  avatar.classList.toggle('moving', moving);
  avatar.classList.toggle('dir-left', moving && dx < -0.005);
  avatar.classList.toggle('dir-right', moving && dx > 0.005);
  renderWorld();
  if (moving || goal) wake();
  else lastTime = 0;
}

function wake() {
  if (!frame) frame = requestAnimationFrame(animateWorld);
}

function endSceneDrag() {
  if (!sceneDrag) return;
  const { pointerId, active } = sceneDrag;
  sceneDrag = null;
  dragGuide.hidden = true;
  if (pointerId !== undefined && view.hasPointerCapture(pointerId)) {
    view.releasePointerCapture(pointerId);
  }
  if (active) wake();
}

function stopWalking() {
  endSceneDrag();
  goal = null;
  movement.clear();
  avatar.classList.remove('moving', 'dir-left', 'dir-right');
  lastTime = 0;
}

function clearBowTimers() {
  bowTimers.forEach((id) => clearTimeout(id));
  bowTimers = [];
}

function approach(id) {
  if (journey.dataset.mode !== 'walk' || bowing) return;
  stopWalking();
  const destination = destinations[id];
  if (reducedMotion.matches) {
    Object.assign(player, { x: destination.x, y: destination.y });
    renderWorld();
    return;
  }
  goal = destination;
  wake();
}

function enterWriting() {
  stopWalking();
  journey.dataset.mode = 'write';
  byId('walkTools').hidden = true;
  studio.hidden = false;
  view.inert = true;
  byId('location').textContent = '观自在境 · 西寮';
  byId('title').textContent = '熟宣抄经壁';
  tpAudio.setMode('write');
  calligraphy.showGallery();
}

function leaveWriting() {
  studio.hidden = true;
  journey.dataset.mode = 'walk';
  view.inert = false;
  byId('walkTools').hidden = false;
  byId('location').textContent = '观自在境 · 第三人称';
  byId('title').textContent = '行愿道场';
  tpAudio.setMode('walk');
  renderWorld();
  interact.focus({ preventScroll: true });
}

/**
 * 真实四段式「合十礼佛」人物动作序列：
 * 静立 -> 侧身双手合十 -> 躬身深拜 -> 起身合十回向 -> 归位静立
 */
function act() {
  if (!currentDestination || bowing || journey.dataset.mode !== 'walk') return;
  if (currentDestination === 'walls') {
    enterWriting();
    return;
  }
  stopWalking();
  clearBowTimers();
  bowing = true;
  interact.disabled = true;
  const hint = byId('walkHint');
  playSoftTempleChime();

  const fast = reducedMotion.matches;
  const tPalms = fast ? 220 : 620;
  const tBowEnd = fast ? 680 : 1820;
  const tRiseEnd = fast ? 950 : 2420;

  // 第一段：合十起手
  avatar.dataset.pose = 'palms';
  hint.textContent = '双手合十，凝神瞻礼观世音菩萨……';

  // 第二段：躬身深拜
  bowTimers.push(window.setTimeout(() => {
    avatar.dataset.pose = 'bow';
    hint.textContent = '躬身深拜，愿众生安乐自在……';
  }, tPalms));

  // 第三段：缓缓起身合十回向
  bowTimers.push(window.setTimeout(() => {
    avatar.dataset.pose = 'palms';
    hint.textContent = '缓缓起身，合十回向。';
  }, tBowEnd));

  // 第四段：礼毕静立（同步累加主道场九品功德）
  bowTimers.push(window.setTimeout(() => {
    avatar.dataset.pose = 'stand';
    bowing = false;
    bows += 1;
    if (bows % 3 === 0) scatterBowGold(byId('shrineGold'));
    recordMainWorship();
    refreshDestination();
    hint.textContent = `已诚心礼佛 ${bows} 拜（已计入道场功德），可静立片刻或移步抄经壁。`;
  }, tRiseEnd));
}

function isCompactView() {
  return smallViewport.matches || journey.matches('.portrait-layout, .mobile-preview');
}

// 手机竖版 / 宽屏版 切换（支持 ?view=mobile URL 参数直达竖版）
function syncPortraitLayout() {
  journey.classList.toggle('portrait-layout', portraitViewport.matches);
  if (!currentDestination) refreshDestination();
  requestAnimationFrame(renderWorld);
}

portraitViewport.addEventListener('change', syncPortraitLayout);
smallViewport.addEventListener('change', syncPortraitLayout);
syncPortraitLayout();

function setMobilePreview(enabled) {
  journey.classList.toggle('mobile-preview', enabled);
  if (viewportModeBtn) {
    viewportModeBtn.textContent = enabled ? '宽屏版' : '手机竖版';
    viewportModeBtn.setAttribute('aria-pressed', String(enabled));
  }
  if (!currentDestination) refreshDestination();
  requestAnimationFrame(renderWorld);
}

if (viewportModeBtn) {
  viewportModeBtn.addEventListener('click', () => {
    setMobilePreview(!journey.classList.contains('mobile-preview'));
  });
}

if (new URLSearchParams(location.search).get('view') === 'mobile') {
  setMobilePreview(true);
}

document.querySelectorAll('[data-go]').forEach((button) => {
  button.addEventListener('click', () => approach(button.dataset.go));
});
interact.addEventListener('click', act);

// 手机端：手指在场景任意处滑动，浮标随指尖跟进，转向零延迟、流畅顺滑
function beginSceneDrag(target, clientX, clientY, { pointerId, touchId }) {
  suppressSceneClick = false;
  if (journey.dataset.mode !== 'walk' || bowing || target.closest('button')) return;
  sceneDrag = {
    pointerId,
    touchId,
    startX: clientX,
    startY: clientY,
    active: false,
    dx: 0,
    dy: 0,
    smoothDx: 0,
    smoothDy: 0,
  };
}

function updateSceneDrag(clientX, clientY) {
  if (!sceneDrag) return;
  let offsetX = clientX - sceneDrag.startX;
  let offsetY = clientY - sceneDrag.startY;
  let distance = Math.hypot(offsetX, offsetY);

  if (!sceneDrag.active) {
    if (distance <= dragDeadZone) return;
    sceneDrag.active = true;
    suppressSceneClick = true;
    goal = null;
    if (sceneDrag.pointerId !== undefined) view.setPointerCapture(sceneDrag.pointerId);
    dragGuide.hidden = false;
  }

  // 动态浮动锚点：超过拖拽半径时锚点随指尖平移，折返/转向立刻响应
  if (distance > dragRadius) {
    const nx = offsetX / distance;
    const ny = offsetY / distance;
    sceneDrag.startX = clientX - nx * dragRadius;
    sceneDrag.startY = clientY - ny * dragRadius;
    offsetX = nx * dragRadius;
    offsetY = ny * dragRadius;
    distance = dragRadius;
  }

  const bounds = view.getBoundingClientRect();
  dragGuide.style.left = `${sceneDrag.startX - bounds.left}px`;
  dragGuide.style.top = `${sceneDrag.startY - bounds.top}px`;

  const strength = clamp((distance - dragDeadZone) / (dragRadius - dragDeadZone), 0, 1);
  // 轻微加速曲线，轻滑也能流畅起步
  const eased = strength > 0 ? 0.25 + 0.75 * strength : 0;
  sceneDrag.dx = distance ? offsetX / distance * eased : 0;
  sceneDrag.dy = distance ? offsetY / distance * eased : 0;
  dragGuide.style.setProperty('--drag-x', `${sceneDrag.dx * 22}px`);
  dragGuide.style.setProperty('--drag-y', `${sceneDrag.dy * 22}px`);
  wake();
}

// 触屏原生 touch 通道（防止 iOS/Android 浏览器下拉刷新或滚动抢占）
view.addEventListener('touchstart', (event) => {
  if (event.touches.length !== 1) {
    endSceneDrag();
    return;
  }
  const t = event.touches[0];
  beginSceneDrag(event.target, t.clientX, t.clientY, { touchId: t.identifier });
}, { passive: true });

view.addEventListener('touchmove', (event) => {
  if (sceneDrag?.touchId === undefined) return;
  const t = Array.from(event.touches).find((pt) => pt.identifier === sceneDrag.touchId);
  if (!t) return;
  if (event.cancelable) event.preventDefault();
  updateSceneDrag(t.clientX, t.clientY);
}, { passive: false });

window.addEventListener('touchend', (event) => {
  if (sceneDrag?.touchId === undefined) return;
  if (Array.from(event.changedTouches).some((pt) => pt.identifier === sceneDrag.touchId)) {
    endSceneDrag();
  }
});
window.addEventListener('touchcancel', () => {
  if (sceneDrag?.touchId !== undefined) endSceneDrag();
});

// 桌面竖屏预览鼠标拖动通道（宽屏保持点击地面 + 键盘上下左右/WASD 操控）
view.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'mouse' || !event.isPrimary || event.button !== 0) return;
  if (!isCompactView()) return;
  beginSceneDrag(event.target, event.clientX, event.clientY, { pointerId: event.pointerId });
});

view.addEventListener('pointermove', (event) => {
  if (event.pointerId !== sceneDrag?.pointerId) return;
  updateSceneDrag(event.clientX, event.clientY);
});

for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, (event) => {
    if (event.pointerId === sceneDrag?.pointerId) endSceneDrag();
  });
}
view.addEventListener('lostpointercapture', (event) => {
  if (event.pointerId === sceneDrag?.pointerId) endSceneDrag();
});

view.addEventListener('click', (event) => {
  if (suppressSceneClick) {
    suppressSceneClick = false;
    return;
  }
  if (journey.dataset.mode !== 'walk' || bowing) return;
  if (event.target.closest('button')) return;
  const rect = landscape.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const tx = clamp((event.clientX - rect.left) / rect.width, 0.14, 0.88);
  const ty = clamp((event.clientY - rect.top) / rect.height, 0.64, 0.94);
  stopWalking();
  goal = { x: tx, y: ty };
  wake();
});

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (journey.dataset.mode === 'write') {
    if (key === 'escape') calligraphy.goBack();
    return;
  }
  if (key === 'e' && !event.repeat) {
    act();
    return;
  }
  const direction = directionByKey[key];
  if (!direction || bowing) return;
  event.preventDefault();
  goal = null;
  movement.set(key, direction);
  if (!event.repeat && !frame) animateWorld(performance.now());
  else wake();
});
document.addEventListener('keyup', (event) => {
  if (movement.delete(event.key.toLowerCase())) wake();
});
window.addEventListener('blur', stopWalking);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopWalking();
});

document.querySelectorAll('[data-move]').forEach((button) => {
  button.addEventListener('pointerdown', (event) => {
    if (bowing || event.button !== 0) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    goal = null;
    movement.set(event.pointerId, button.dataset.move);
    if (!frame) animateWorld(performance.now());
    else wake();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, (event) => {
      if (movement.delete(event.pointerId)) wake();
    });
  }
});

new ResizeObserver(renderWorld).observe(view);

const userName = readMainUserName();
if (userName) {
  byId('location').textContent = `观自在境 · ${userName}`;
}

const calligraphy = new MuralStudio(leaveWriting);
renderWorld();
