/**
 * Estimate unmarked sentence starts between real recording anchors.
 * Anchors use the source audio clock, in seconds.
 */
export function buildChantTiming(sentences, duration, offset, anchors) {
  if (!sentences.length || !Number.isFinite(duration) || duration <= 0) return [];
  const boundaries = [
    { index: 0, time: Math.max(0, Math.min(duration, -offset)) },
    ...anchors.filter(({ index, time }) => index >= 0 && index < sentences.length && time < duration),
    { index: sentences.length, time: duration },
  ];
  if (boundaries[1].index === 0) boundaries.shift();
  else boundaries[0].time = Math.min(boundaries[0].time, boundaries[1].time);
  const starts = [];
  const ratioAt = (index) => sentences[index]?.startRatio ?? 1;
  for (let i = 1; i < boundaries.length; i++) {
    const from = boundaries[i - 1];
    const to = boundaries[i];
    const low = ratioAt(from.index);
    const span = ratioAt(to.index) - low;
    for (let index = from.index; index < to.index; index++) {
      const ratio = span ? (ratioAt(index) - low) / span : 0;
      starts[index] = from.time + (to.time - from.time) * ratio;
    }
  }
  return starts;
}

/**
 * 丢弃会让整篇时间轴被压扁／拉伸的失效锚点。
 * 判定：任意相邻锚点区间内，平均每句时长必须落在全篇均值的 0.2～5 倍之间。
 * 单条离谱锚点（例如在音频末尾把第 1 句标成起点）会把整篇挤进几十秒，
 * 表现为高亮自动逐句狂跳到末尾，与音频脱节。
 */
export function sanitizeChantAnchors(sentences, duration, offset, anchors) {
  const count = sentences.length;
  const list = Array.isArray(anchors) ? anchors : [];
  if (!list.length || !count || !Number.isFinite(duration) || duration <= 0) {
    return { anchors: [], dropped: list.length };
  }
  const start = Math.max(0, Math.min(duration, -offset || 0));
  const average = Math.max(0.2, (duration - start) / count);
  let dropped = 0;
  const kept = [];
  list
    .filter(({ index, time } = {}) => Number.isFinite(index) && Number.isFinite(time))
    .sort((a, b) => a.index - b.index)
    .forEach((item) => {
      if (item.index < 0 || item.index >= count || item.time < 0 || item.time > duration) {
        dropped += 1;
        return;
      }
      const last = kept[kept.length - 1];
      if (last && (item.index <= last.index || item.time <= last.time)) {
        dropped += 1;
        return;
      }
      kept.push({ index: item.index, time: item.time });
    });

  const firstBadSegment = (arr) => {
    const marks = [{ index: 0, time: start }, ...arr, { index: count, time: duration }];
    for (let i = 1; i < marks.length; i += 1) {
      const span = marks[i].time - marks[i - 1].time;
      const lines = marks[i].index - marks[i - 1].index;
      if (lines <= 0) continue;
      const per = span / lines;
      if (per < average * 0.2 || per > average * 5) return i - 1;
    }
    return -1;
  };

  let bad = firstBadSegment(kept);
  let guard = 0;
  // 最后一段越界时 i-1 会等于 kept.length，必须夹回已有下标，否则 splice 空转
  while (bad >= 0 && kept.length && guard < 64) {
    kept.splice(Math.min(bad, kept.length - 1), 1);
    dropped += 1;
    guard += 1;
    bad = firstBadSegment(kept);
  }
  return { anchors: kept, dropped };
}

export function placeChantAnchor(anchors, index, time) {
  const next = anchors.filter((item) => item.index !== index);
  if (next.some((item) => item.index < index ? item.time >= time : item.time <= time)) return null;
  return [...next, { index, time }].sort((a, b) => a.index - b.index);
}

/**
 * 把用户标记（锚点）叠加到对齐表上：
 * 标记点是「这句真正开始于 t」，所以先算出该句的偏移量，
 * 再在相邻标记之间线性过渡，避免硬折线。
 */
export function applyTableAnchors(starts, anchors, duration) {
  const base = Array.isArray(starts) ? starts : [];
  const out = base.slice();
  const total = out.length;
  if (!total) return out;
  const marks = (Array.isArray(anchors) ? anchors : [])
    .filter(({ index }) => Number.isFinite(index) && index > 0 && index < total)
    .map(({ index, time }) => ({ index, delta: time - base[index] }))
    .sort((a, b) => a.index - b.index);
  if (!marks.length) return out;
  // 单个标记只影响前后 15 句，向外线性衰减；
  // 这样点错一句不会把整段都带偏，多点几次则逐段收敛到准确。
  const WINDOW = 15;
  const shift = new Array(total).fill(0);
  for (const mark of marks) {
    for (let i = 1; i < total; i += 1) {
      const dist = Math.abs(i - mark.index);
      if (dist > WINDOW) continue;
      shift[i] += mark.delta * (1 - dist / (WINDOW + 1));
    }
  }
  for (let i = 1; i < total; i += 1) {
    out[i] = base[i] + shift[i];
    out[i] = Math.max(out[i], out[i - 1] + 0.05);
    if (Number.isFinite(duration) && duration > 0) out[i] = Math.min(out[i], duration - 0.05);
  }
  out[0] = Math.max(0, Math.min(out[0], out[1] - 0.05));
  return out;
}
