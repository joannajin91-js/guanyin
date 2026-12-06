/**
 * 观自在境 · 编号档案（前端）
 * 编号 + 口令 = 一个人的完整档案：经卷、灵签、回向、功德与进度。
 * 本地仍旧 localStorage 做缓存，联网时把整份档案同步到编号下；换设备用编号+口令取回。
 * 不做统计、不做埋点。
 */
import { STORAGE_KEY } from './store.js';

const ACCOUNT_KEY = 'guanyin_account_v1';
const GUEST_BACKUP_KEY = 'guanyin_sanctuary_guest_backup_v1';

let current = null; // { no, token, name, syncedAt }
let pushTimer = null;
let pushing = false;
let lastError = '';

function loadAccount() {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    current = raw ? JSON.parse(raw) : null;
  } catch {
    current = null;
  }
  return current;
}

function saveAccount(next) {
  current = next;
  try {
    if (next) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(next));
    else localStorage.removeItem(ACCOUNT_KEY);
  } catch {}
}

export function getAccount() {
  return current || loadAccount();
}

export function lastSyncError() {
  return lastError;
}

function bytesToBase64(bytes) {
  let out = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(out);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

export async function packState(state) {
  const text = JSON.stringify(state);
  if (typeof CompressionStream !== 'function') return { data: `raw:${bytesToBase64(new TextEncoder().encode(text))}`, raw: true };
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = await new Response(stream).arrayBuffer();
  return { data: `gz:${bytesToBase64(new Uint8Array(buf))}`, raw: false };
}

export async function unpackState(data) {
  if (!data) return null;
  if (data.startsWith('raw:')) {
    return JSON.parse(new TextDecoder().decode(base64ToBytes(data.slice(4))));
  }
  if (data.startsWith('gz:')) {
    if (typeof DecompressionStream !== 'function') return null;
    const bytes = base64ToBytes(data.slice(3));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const text = await new Response(stream).text();
    return JSON.parse(text);
  }
  return null;
}

async function api(path, options = {}) {
  const headers = { 'content-type': 'application/json', ...(options.headers || {}) };
  const acc = getAccount();
  if (acc?.token) headers.authorization = `Bearer ${acc.token}`;
  const res = await fetch(path, { ...options, headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.ok === false) {
    throw new Error(body.error || `请求失败（${res.status}）`);
  }
  return body;
}

export async function register({ name, sealStyle, pass, state }) {
  const packed = await packState(state);
  const body = await api('/api/account/register', {
    method: 'POST',
    body: JSON.stringify({
      name,
      sealStyle,
      pass,
      archive: { data: packed.data, updatedAt: Date.now() },
    }),
  });
  saveAccount({ no: body.no, token: body.token, name: body.name, syncedAt: Date.now() });
  return body;
}

/** 六位数字编号归一：容忍空格与旧格式 */
export function normalizeNo(input) {
  const raw = String(input || '').trim().toUpperCase().replace(/\s/g, '');
  if (/^GY-?\d{4}-?\d{6}$/.test(raw)) {
    const m = raw.replace(/-/g, '').match(/^GY(\d{4})(\d{6})$/);
    return m ? `GY-${m[1]}-${m[2]}` : '';
  }
  const digits = raw.replace(/\D/g, '');
  return digits.length === 6 ? digits : '';
}

/** 换成自己好记的六位数字，返回新编号 */
export async function changeNumber(nextNo) {
  const acc = getAccount();
  if (!acc?.token) throw new Error('尚未绑定编号');
  const no = normalizeNo(nextNo);
  if (!no) throw new Error('请填写六位数字');
  const body = await api('/api/account/rename', {
    method: 'POST',
    body: JSON.stringify({ no }),
  });
  saveAccount({ ...acc, no: body.no, token: body.token });
  return body.no;
}

export async function login({ no, pass }) {
  const body = await api('/api/account/login', {
    method: 'POST',
    body: JSON.stringify({ no, pass }),
  });
  saveAccount({ no: body.no, token: body.token, name: body.name, syncedAt: Date.now() });
  let state = null;
  if (body.data) {
    try {
      state = await unpackState(body.data);
    } catch (err) {
      console.warn('档案解包失败', err);
    }
  }
  return { ...body, state };
}

export function logout() {
  saveAccount(null);
}

/** 把当前本地档案盖到编号下（登录后调用一次，确认归属） */
export async function pushNow(state) {
  const acc = getAccount();
  if (!acc?.token) return false;
  const packed = await packState(state);
  try {
    await api('/api/archive', {
      method: 'PUT',
      body: JSON.stringify({ data: packed.data, updatedAt: Date.now() }),
    });
    saveAccount({ ...acc, syncedAt: Date.now() });
    lastError = '';
    return true;
  } catch (err) {
    lastError = err.message || '同步失败';
    console.warn('档案同步失败', err);
    return false;
  }
}

/** saveState 之后调用：1.2s 合并一次上传，避免频繁请求 */
export function scheduleSync(state) {
  const acc = getAccount();
  if (!acc?.token || pushing) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(async () => {
    pushing = true;
    try {
      await pushNow(state);
    } finally {
      pushing = false;
    }
  }, 1200);
}

/** 登录后把服务端档案落到本地；原游客档案先备份，可回退 */
export function adoptArchive(state) {
  try {
    const guest = localStorage.getItem(STORAGE_KEY);
    if (guest) localStorage.setItem(GUEST_BACKUP_KEY, guest);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('档案写入失败', err);
  }
}

export function restoreGuestArchive() {
  try {
    const guest = localStorage.getItem(GUEST_BACKUP_KEY);
    if (!guest) return false;
    localStorage.setItem(STORAGE_KEY, guest);
    return true;
  } catch {
    return false;
  }
}

loadAccount();