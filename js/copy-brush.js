// Stroke outlines and medians from Make Me a Hanzi (Arphic Public License).
// The source grid is 1024 units square, with the upper-left at (0, 900).
const grid = 1024;
const top = 900;
const ink = '#27180f';

export function prepareBrushGlyph([outlines, medians]) {
  return outlines.map((outline, index) => {
    const median = medians[index];
    const distances = [0];
    for (let i = 1; i < median.length; i++) {
      distances.push(distances[i - 1] + Math.hypot(
        median[i][0] - median[i - 1][0],
        median[i][1] - median[i - 1][1],
      ));
    }
    return { path: new Path2D(outline), median, distances, length: distances.at(-1) };
  });
}

function placeGlyph(ctx, x, y, size) {
  const scale = size / grid;
  ctx.translate(x, y + top * scale);
  ctx.scale(scale, -scale);
}

export function drawBrushInk(ctx, glyph, complete, progress, x, y, size, guide = false) {
  ctx.save();
  placeGlyph(ctx, x, y, size);

  if (guide) {
    ctx.fillStyle = 'rgba(100, 67, 34, .13)';
    for (const { path } of glyph) ctx.fill(path);
  }

  ctx.fillStyle = ink;
  for (let i = 0; i < complete; i++) ctx.fill(glyph[i].path);
  const next = glyph[complete];

  if (next && progress > 0) {
    if (progress >= 1 || !next.length) {
      ctx.fill(next.path);
    } else {
      // Reveal the actual brush outline along its centreline as the visitor moves.
      ctx.clip(next.path);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 210;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const limit = next.length * progress;
      const [sx, sy] = next.median[0];
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      for (let i = 1; i < next.median.length; i++) {
        const [px, py] = next.median[i - 1];
        const [nx, ny] = next.median[i];
        const start = next.distances[i - 1];
        const span = next.distances[i] - start;
        const portion = span ? Math.min((limit - start) / span, 1) : 1;
        ctx.lineTo(px + (nx - px) * portion, py + (ny - py) * portion);
        if (portion < 1 || next.distances[i] >= limit) break;
      }
      ctx.stroke();
    }
  } else if (guide && next) {
    ctx.fillStyle = 'rgba(151, 60, 30, .39)';
    ctx.fill(next.path);
    const [sx, sy] = next.median[0];
    ctx.beginPath();
    ctx.arc(sx, sy, 23, 0, Math.PI * 2);
    ctx.fillStyle = '#e9bc64';
    ctx.fill();
    ctx.strokeStyle = '#953a24';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  ctx.restore();
}
