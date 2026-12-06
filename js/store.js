/**
 * 状态存储与通用工具模块（支持 localStorage 配额异常兜底）
 */
export const STORAGE_KEY = 'guanyin_sanctuary_state_v1';

export const DEFAULT_STATE = {
  user: null,
  incenseLit: false,
  incenseType: 'agarwood',
  activeOfferings: [],
  stats: {
    worships: 0,
    incenses: 0,
    bells: 0,
    cleansed: 0,
    muyuTaps: 0,
    meditateMins: 0,
    chantsCompleted: 0,
    malaBeads: 0,
    malaRounds: 0,
  },
  userLamps: [],
  wishes: [],
  communityLights: {},
  copies: [],
  oracles: [],
  dailyLogs: {},
  dedications: [],
  metForms: [],
  yuantongSeal: false,
  theaterProgress: { fireHouse: false, poorSon: false, fireHouseChoice: null },
  readingPoint: null,
  copyPoint: null,
  copyDrafts: {},
  chantCalibrations: {}, // `${dialect}_${pinNo}` -> offsetSec
};

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      activeOfferings: Array.isArray(parsed.activeOfferings) ? parsed.activeOfferings : [],
      stats: { ...DEFAULT_STATE.stats, ...(parsed.stats || {}) },
      userLamps: Array.isArray(parsed.userLamps) ? parsed.userLamps : [],
      dailyLogs: parsed.dailyLogs && typeof parsed.dailyLogs === 'object' ? parsed.dailyLogs : {},
      dedications: Array.isArray(parsed.dedications) ? parsed.dedications : [],
      metForms: Array.isArray(parsed.metForms) ? parsed.metForms : [],
      yuantongSeal: Boolean(parsed.yuantongSeal),
      theaterProgress: {
        fireHouse: false,
        poorSon: false,
        fireHouseChoice: null,
        ...(parsed.theaterProgress || {}),
      },
      copyDrafts: parsed.copyDrafts || {},
      chantCalibrations: parsed.chantCalibrations || {},
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    // 已登录编号时，把整份档案合并后同步到服务端（未登录为空操作）
    if (typeof globalThis.__gyArchiveSync === 'function') {
      try { globalThis.__gyArchiveSync(state); } catch {}
    }
  } catch (err) {
    // 移动端隐私模式或存储配额满时，保留最新抄经记录重试一次
    if (err && err.name === 'QuotaExceededError' && Array.isArray(state.copies) && state.copies.length > 5) {
      try {
        const trimmed = { ...state, copies: state.copies.slice(0, 5) };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      } catch {}
    }
  }
}

export function formatDate(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatClock(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '--:--';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getSealText(name = '听松') {
  const clean = name.replace(/居士|行者/g, '').trim() || name.trim() || '听松';
  return clean.slice(0, 2);
}

export function vibrate(pattern) {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try { navigator.vibrate(pattern); } catch {}
  }
}
