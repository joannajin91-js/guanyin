/**
 * 宋韵熟宣高清海报导出模块（观音灵签长图 & 抄经墨宝挂轴）
 */
import { assetUrl } from './config.js?v=1';

const HANDWRITE_FONT = '"Kai Zen", "Kaiti SC", "STKaiti", "KaiTi", "楷体", "Kaiti TC", serif';
const SERIF_FONT = '"Noto Serif SC", "Noto Serif TC", "Songti SC", serif';

/* 确保画布用到的两种中文字体已真正加载，避免落回系统默认字体 */
async function ensurePosterFonts() {
  if (!document.fonts) return;
  try { await document.fonts.ready; } catch {}
  const loads = [];
  if (document.fonts.load) {
    loads.push(document.fonts.load(`400 34px ${HANDWRITE_FONT}`, '妙法蓮華經觀世音菩薩普門品'));
    loads.push(document.fonts.load(`500 24px ${SERIF_FONT}`, '观自在境熟宣抄经墨宝'));
  }
  try { await Promise.all(loads); } catch {}
}


function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawXuanBackground(ctx, W, H) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#f7eedb');
  grad.addColorStop(0.5, '#efe1c4');
  grad.addColorStop(1, '#e4cfa8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 熟宣细微横向帘纹
  ctx.strokeStyle = 'rgba(120, 88, 46, 0.045)';
  ctx.lineWidth = 1;
  for (let y = 24; y < H; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // 纸面宣花颗粒
  ctx.fillStyle = 'rgba(130, 92, 44, 0.035)';
  for (let i = 0; i < 420; i++) {
    const px = ((i * 7919) % 1000) / 1000 * W;
    const py = ((i * 6271) % 1000) / 1000 * H;
    const r = (i % 3) + 0.8;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 古籍双栏框线
  ctx.strokeStyle = '#967340';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.strokeStyle = 'rgba(130, 94, 48, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 48, W - 96, H - 96);

  // 四角回纹饰角
  const corners = [
    [48, 48, 1, 1],
    [W - 48, 48, -1, 1],
    [48, H - 48, 1, -1],
    [W - 48, H - 48, -1, -1],
  ];
  ctx.strokeStyle = '#967340';
  ctx.lineWidth = 2.5;
  corners.forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * 28);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * 28, cy);
    ctx.stroke();
  });
}

function drawCinnabarSeal(ctx, x, y, size, text, hollow = false) {
  ctx.save();
  const r = 8;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, r);
  if (hollow) {
    ctx.fillStyle = 'rgba(247, 238, 219, 0.72)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#a83124';
    ctx.stroke();
  } else {
    ctx.fillStyle = '#a83124';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 240, 220, 0.45)';
    ctx.strokeRect(x + 5, y + 5, size - 10, size - 10);
  }

  const chars = Array.from((text || '听松').slice(0, 2));
  ctx.fillStyle = hollow ? '#a83124' : '#f8eee0';
  ctx.font = `700 ${Math.round(size * 0.4)}px ${HANDWRITE_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (chars.length === 1) {
    ctx.fillText(chars[0], x + size / 2, y + size / 2 + 2);
  } else {
    ctx.fillText(chars[0], x + size / 2, y + size * 0.32);
    ctx.fillText(chars[1], x + size / 2, y + size * 0.71);
  }
  ctx.restore();
}

function wrapText(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const ch of Array.from(String(text || ''))) {
    if (ch === '\n') {
      lines.push(line);
      line = '';
      continue;
    }
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * 渲染宋韵白描观音灵签高清长图
 */
export async function renderOraclePoster({ slip, userName, sealText, sealHollow = false, dateText }) {
  const W = 1080;
  const H = 1720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  await ensurePosterFonts();

  drawXuanBackground(ctx, W, H);

  // 顶部抬头
  ctx.fillStyle = '#7a5c34';
  ctx.font = `500 24px ${SERIF_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('观自在境', W / 2, 108);

  // 宋韵白描观音像
  const artW = 240;
  const artH = 300;
  const artX = (W - artW) / 2;
  const artY = 142;
  const img = await loadImage(assetUrl('assets/song-baimiao-guanyin.jpg'));
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(artX, artY, artW, artH, 14);
  ctx.clip();
  if (img) {
    const scale = Math.max(artW / img.width, artH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, artX + (artW - dw) / 2, artY + (artH - dh) * 0.22, dw, dh);
  } else {
    ctx.fillStyle = '#e5d4b3';
    ctx.fillRect(artX, artY, artW, artH);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(130, 94, 48, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(artX, artY, artW, artH, 14);
  ctx.stroke();

  // 签号与签题
  const slipNoLabel = typeof slip.no === 'number' ? `第${slip.no}签` : String(slip.no || '');
  const slipTitleLabel = slip.grade && !String(slip.title || '').includes('·')
    ? `${slip.grade} · ${slip.title}`
    : (slip.title || '');
  const slipVerseText = Array.isArray(slip.poem) ? slip.poem.join('\n') : (slip.verse || '');
  const slipNoteText = slip.meaning || slip.note || '';

  ctx.fillStyle = '#6e522e';
  ctx.font = `500 28px ${SERIF_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`宋韵白描观音灵签 · ${slipNoLabel}`, W / 2, 504);

  ctx.fillStyle = '#2c1d10';
  ctx.font = `700 60px ${HANDWRITE_FONT}`;
  ctx.fillText(slipTitleLabel, W / 2, 586);

  // 签诗分割线与正文
  ctx.strokeStyle = 'rgba(120, 88, 46, 0.34)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(116, 636);
  ctx.lineTo(W - 116, 636);
  ctx.stroke();

  ctx.fillStyle = '#24170c';
  ctx.font = `400 44px ${HANDWRITE_FONT}`;
  const verseLines = wrapText(ctx, slipVerseText, W - 240);
  let y = 708;
  verseLines.forEach((line) => {
    ctx.fillText(line, W / 2, y);
    y += 72;
  });

  if (slip.source) {
    ctx.fillStyle = '#6b5030';
    ctx.font = `400 26px ${SERIF_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`—— ${slip.source}`, W - 126, y + 6);
    y += 26;
  }

  const lineAfterVerseY = y + 26;
  ctx.strokeStyle = 'rgba(120, 88, 46, 0.34)';
  ctx.beginPath();
  ctx.moveTo(116, lineAfterVerseY);
  ctx.lineTo(W - 116, lineAfterVerseY);
  ctx.stroke();

  // 白话解签框
  const noteTop = lineAfterVerseY + 38;
  ctx.font = `400 30px ${SERIF_FONT}`;
  const noteLines = wrapText(ctx, slipNoteText, W - 292);
  const noteH = noteLines.length * 52 + 64;
  ctx.fillStyle = 'rgba(120, 88, 46, 0.10)';
  ctx.beginPath();
  ctx.roundRect(110, noteTop, W - 220, noteH, 18);
  ctx.fill();

  ctx.fillStyle = '#3c2a19';
  ctx.textAlign = 'left';
  noteLines.forEach((line, i) => {
    ctx.fillText(line, 146, noteTop + 56 + i * 52);
  });

  // 「今日小修行」卡片（新版 50 签）或四维分项简释（旧签兼容）
  let aspectsBottom = noteTop + noteH + 34;
  if (slip.practice) {
    ctx.font = `400 28px ${SERIF_FONT}`;
    const pLines = wrapText(ctx, slip.practice, W - 292);
    const pBoxH = pLines.length * 48 + 94;
    ctx.fillStyle = 'rgba(255, 250, 238, 0.66)';
    ctx.strokeStyle = 'rgba(138, 92, 42, 0.36)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(110, aspectsBottom, W - 220, pBoxH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#8b3a22';
    ctx.font = `600 26px ${SERIF_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('【今日小修行】', 140, aspectsBottom + 48);

    ctx.fillStyle = '#332212';
    ctx.font = `400 28px ${SERIF_FONT}`;
    pLines.forEach((line, i) => {
      ctx.fillText(line, 146, aspectsBottom + 96 + i * 48);
    });
    aspectsBottom += pBoxH + 28;
  } else if (slip.aspects) {
    const items = [
      ['心境', slip.aspects.mind],
      ['事业', slip.aspects.career],
      ['家宅', slip.aspects.family],
      ['善缘', slip.aspects.affinity],
    ];
    const colW = (W - 244) / 2;
    const cardH = 112;
    items.forEach(([label, desc], idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = 110 + col * (colW + 24);
      const by = aspectsBottom + row * (cardH + 20);
      ctx.fillStyle = 'rgba(255, 250, 238, 0.56)';
      ctx.strokeStyle = 'rgba(130, 94, 48, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, colW, cardH, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#8b3a22';
      ctx.font = `600 24px ${SERIF_FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`【${label}】`, bx + 20, by + 42);

      ctx.fillStyle = '#3d2c1b';
      ctx.font = `400 24px ${SERIF_FONT}`;
      ctx.fillText(desc || '', bx + 26, by + 84);
    });
    aspectsBottom += cardH * 2 + 54;
  }

  // 底部静心免责小字
  ctx.fillStyle = 'rgba(105, 80, 48, 0.78)';
  ctx.font = `400 20px ${SERIF_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('灵签仅供静心参考，不作医疗、法律、投资等重大决定的依据。', W / 2, H - 236);

  // 底部落款与朱砂印
  const footY = Math.max(aspectsBottom + 24, H - 210);
  drawCinnabarSeal(ctx, 114, footY, 96, sealText, sealHollow);

  ctx.fillStyle = '#3f2d1b';
  ctx.font = `500 28px ${SERIF_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`${userName || '有缘居士'} · 谨受法语`, 234, footY + 38);

  ctx.fillStyle = '#755835';
  ctx.font = `400 24px ${SERIF_FONT}`;
  ctx.fillText(dateText || '', 234, footY + 78);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#7a5c34';
  ctx.font = `400 23px ${HANDWRITE_FONT}`;
  ctx.fillText('一念清净 · 万象澄明', W - 114, footY + 62);

  return canvas.toDataURL('image/png');
}

/**
 * 渲染熟宣抄经长卷高清墨宝挂轴
 */
export async function renderCopyPoster({
  sourceCanvas,
  chapterTitle,
  verseExcerpt,
  draftProgress = '',
  userName,
  sealText,
  sealHollow = false,
  dateText,
}) {
  const W = 1080;
  const H = 1480;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  await ensurePosterFonts();

  // 深黛古锦装裱底色
  const mountGrad = ctx.createLinearGradient(0, 0, 0, H);
  mountGrad.addColorStop(0, '#1e211d');
  mountGrad.addColorStop(0.5, '#171915');
  mountGrad.addColorStop(1, '#1f221d');
  ctx.fillStyle = mountGrad;
  ctx.fillRect(0, 0, W, H);

  // 古锦暗金双线框
  ctx.strokeStyle = 'rgba(214, 178, 114, 0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.strokeStyle = 'rgba(214, 178, 114, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(46, 46, W - 92, H - 92);

  // 顶部鎏金题签
  ctx.fillStyle = '#e5c687';
  ctx.font = `500 24px ${SERIF_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('观自在境 · 熟宣抄经墨宝', W / 2, 118);

  ctx.fillStyle = '#f3dfb0';
  ctx.font = `700 48px ${HANDWRITE_FONT}`;
  ctx.fillText(`《${chapterTitle || '妙法蓮華經'}》`, W / 2, 194);

  // 中部熟宣画心区域
  const innerX = 72;
  const innerY = 248;
  const innerW = W - 144;
  const innerH = 870;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(innerX, innerY, innerW, innerH, 14);
  ctx.clip();
  drawXuanBackground(ctx, W, H);
  ctx.restore();

  // 画心外金边
  ctx.strokeStyle = '#b99252';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(innerX, innerY, innerW, innerH, 14);
  ctx.stroke();

  // 嵌入用户当前真实手写经卷画布
  if (sourceCanvas) {
    const pad = 34;
    const maxW = innerW - pad * 2;
    const maxH = 520;
    const ratio = sourceCanvas.width / Math.max(1, sourceCanvas.height);
    let dw = maxW;
    let dh = dw / ratio;
    if (dh > maxH) {
      dh = maxH;
      dw = dh * ratio;
    }
    const dx = innerX + (innerW - dw) / 2;
    const dy = innerY + 56;
    ctx.save();
    ctx.shadowColor = 'rgba(60, 38, 12, 0.18)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(sourceCanvas, dx, dy, dw, dh);
    ctx.restore();
  }

  // 画心题记：有手写卷快照时在下方标注节录；无快照时直接以手写楷居中书写节录，
  // 保证「匣内展示」与「下载长图」用的是同一套手写字形。
  if (!sourceCanvas) {
    const body = (verseExcerpt || draftProgress || '').trim();
    if (body) {
      const lines = wrapText(ctx, body, innerW - 180).slice(0, 7);
      const lineHeight = 78;
      const startY = innerY + innerH / 2 - ((lines.length - 1) * lineHeight) / 2 + 14;
      ctx.fillStyle = '#2b1c10';
      ctx.font = `400 44px ${HANDWRITE_FONT}`;
      ctx.textAlign = 'center';
      lines.forEach((line, i) => ctx.fillText(line, W / 2, startY + i * lineHeight));
    }
  } else {
    const noteY = innerY + 634;
    ctx.fillStyle = '#6f512c';
    ctx.font = `500 24px ${SERIF_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(draftProgress ? '—— 抄写中 ——' : '—— 所抄经文节录 ——', W / 2, noteY);

    ctx.fillStyle = '#2b1c10';
    ctx.font = `400 34px ${HANDWRITE_FONT}`;
    const excerptLines = wrapText(ctx, draftProgress || verseExcerpt || '', innerW - 140).slice(0, 3);
    excerptLines.forEach((line, i) => {
      ctx.fillText(line, W / 2, noteY + 58 + i * 54);
    });
  }

  // 底部古锦落款区
  const footY = 1184;
  if (sealText) drawCinnabarSeal(ctx, 96, footY + 12, 102, sealText, sealHollow);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#eed7a4';
  ctx.font = `500 32px ${HANDWRITE_FONT}`;
  ctx.fillText(`${userName || '有缘居士'}  沐手敬书`, sealText ? 228 : 96, footY + 54);

  ctx.fillStyle = 'rgba(232, 213, 175, 0.72)';
  ctx.font = `400 24px ${SERIF_FONT}`;
  ctx.fillText(`${dateText || ''}${sealText ? '  ·  钤印存藏' : ''}`, sealText ? 228 : 96, footY + 98);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(232, 213, 175, 0.78)';
  ctx.font = `400 26px ${HANDWRITE_FONT}`;
  ctx.fillText('端砚松烟 · 一笔一静心', W - 96, footY + 76);

  return canvas.toDataURL('image/png');
}

function dataUrlToBlob(dataUrl) {
  const [header, base64] = String(dataUrl).split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function downloadDataUrl(dataUrl, filename) {
  const blob = dataUrlToBlob(dataUrl);
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
}

/**
 * 移动端优先调起系统分享面板（可直接点「存储图像」存入手机相册），
 * 桌面端或不支持文件分享的环境自动回退为高清 PNG Blob 下载。
 */
export async function savePosterImage(dataUrl, filename, title = '观自在境高清海报') {
  const isTouchMobile =
    typeof navigator !== 'undefined'
    && (/iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent || '')
      || (navigator.maxTouchPoints > 1 && window.matchMedia?.('(pointer: coarse)').matches));

  if (isTouchMobile && typeof navigator.share === 'function' && typeof File === 'function') {
    try {
      const blob = dataUrlToBlob(dataUrl);
      const file = new File([blob], filename, { type: 'image/png' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title,
        });
        return { method: 'share' };
      }
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { method: 'cancelled' };
      }
      // 分享失败时静默回退到 Blob 下载
    }
  }

  downloadDataUrl(dataUrl, filename);
  return { method: 'download', isTouchMobile };
}
