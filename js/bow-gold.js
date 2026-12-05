// 第三拜金尘：围绕当前佛像的光源中心散落。
// spot 传入 {x, y, rx, ry}（百分比 / 半径百分比）；第三人为单独画框，使用默认值。
export function scatterBowGold(layer, spot = {}) {
  if (!layer) return;
  layer.replaceChildren();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const n = still ? 26 : 88;
  const x = Number.isFinite(spot.x) ? spot.x : 50;
  const y = Number.isFinite(spot.y) ? spot.y : 38;
  const rx = Number.isFinite(spot.rx) ? spot.rx : 30;
  const ry = Number.isFinite(spot.ry) ? spot.ry : 28;
  const batch = document.createDocumentFragment();

  for (let i = 0; i < n; i += 1) {
    const leaf = document.createElement('i');
    const side = i % 2 ? 1 : -1;
    // 围绕佛像向四周更大范围散开：横向铺到造像两侧之外，纵向从佛光上方延伸到供台前。
    const px = x + side * (3 + Math.random() * rx * 1.55);
    const py = y - ry * .95 + Math.random() * ry * 2.3;
    leaf.style.left = `${Math.max(2, Math.min(98, px)).toFixed(2)}%`;
    leaf.style.top = `${Math.max(4, Math.min(88, py)).toFixed(2)}%`;
    // 小而碎，但保持可见：2.2–4.6px，三种碎片轮廓，靠暖色亮度而非大面积金色反光。
    const width = 2.2 + Math.random() * 2.4;
    leaf.style.width = `${width.toFixed(2)}px`;
    leaf.style.height = `${(width * (.5 + Math.random() * .4)).toFixed(2)}px`;
    leaf.dataset.shard = String(i % 3);
    leaf.style.setProperty('--sway', `${(side * (6 + Math.random() * 22)).toFixed(1)}px`);
    leaf.style.setProperty('--fall', `${Math.min(200, layer.clientHeight * (.16 + Math.random() * .18)).toFixed(1)}px`);
    leaf.style.setProperty('--tilt', `${(-52 + Math.random() * 104).toFixed(0)}deg`);
    leaf.style.animationDelay = `${(Math.floor(i / (still ? 13 : 22)) * .42 + Math.random() * .22).toFixed(2)}s`;
    leaf.style.animationDuration = still ? '2.7s' : `${(3.8 + Math.random() * 1.4).toFixed(2)}s`;
    leaf.addEventListener('animationend', () => leaf.remove(), { once: true });
    batch.appendChild(leaf);
  }
  layer.appendChild(batch);
}
