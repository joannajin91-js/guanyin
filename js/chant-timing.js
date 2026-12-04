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

export function placeChantAnchor(anchors, index, time) {
  const next = anchors.filter((item) => item.index !== index);
  if (next.some((item) => item.index < index ? item.time >= time : item.time <= time)) return null;
  return [...next, { index, time }].sort((a, b) => a.index - b.index);
}
