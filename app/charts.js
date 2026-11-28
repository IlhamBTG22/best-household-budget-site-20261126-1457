// Canvas charts drawn by hand (no library): a donut for category shares
// and grouped bars for income vs spending. Both scale for retina displays
// and redraw at whatever size the layout gives them.

function setup(canvas, cssHeight) {
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth || 300;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  canvas.style.height = cssHeight + 'px';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height: cssHeight };
}

/** Donut of category shares. slices: [{ label, value, color }]. */
export function drawDonut(canvas, slices, centerLabel) {
  const { ctx, width, height } = setup(canvas, 210);
  const total = slices.reduce((s, x) => s + x.value, 0);
  const cx = width / 2;
  const cy = height / 2;
  const rOuter = Math.min(width, height) / 2 - 6;
  const rInner = rOuter * 0.62;

  if (!total) {
    ctx.fillStyle = '#efe7d6';
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b7a72';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No spending yet', cx, cy + 4);
    return;
  }

  let angle = -Math.PI / 2;
  for (const slice of slices) {
    const sweep = (slice.value / total) * Math.PI * 2;
    ctx.fillStyle = slice.color;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
    ctx.arc(cx, cy, rOuter, angle, angle + sweep);
    ctx.arc(cx, cy, rInner, angle + sweep, angle, true);
    ctx.closePath();
    ctx.fill();
    angle += sweep;
  }

  ctx.fillStyle = '#22302c';
  ctx.textAlign = 'center';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(centerLabel.value, cx, cy - 2);
  ctx.fillStyle = '#6b7a72';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(centerLabel.caption, cx, cy + 15);
}

/**
 * Grouped bars: one group per month, income bar beside spending bar.
 * groups: [{ label, income, spending }]; formatTick maps a value to text.
 */
export function drawGroupedBars(canvas, groups, formatTick) {
  const { ctx, width, height } = setup(canvas, 220);
  const padLeft = 8;
  const padRight = 8;
  const padTop = 18;
  const padBottom = 24;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const max = Math.max(1, ...groups.flatMap((g) => [g.income, g.spending]));

  // Gridlines at quarters of the max.
  ctx.strokeStyle = '#e7ddcb';
  ctx.fillStyle = '#6b7a72';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  for (let q = 0; q <= 4; q++) {
    const y = padTop + plotH - (plotH * q) / 4;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(width - padRight, y);
    ctx.stroke();
    if (q > 0) ctx.fillText(formatTick((max * q) / 4), padLeft + 2, y - 3);
  }

  const groupW = plotW / groups.length;
  const barW = Math.min(22, groupW * 0.32);
  groups.forEach((g, i) => {
    const gx = padLeft + i * groupW + groupW / 2;
    const incomeH = (g.income / max) * plotH;
    const spendH = (g.spending / max) * plotH;
    ctx.fillStyle = '#0f766e';
    roundBar(ctx, gx - barW - 2, padTop + plotH - incomeH, barW, incomeH);
    ctx.fillStyle = '#d97706';
    roundBar(ctx, gx + 2, padTop + plotH - spendH, barW, spendH);
    ctx.fillStyle = '#6b7a72';
    ctx.textAlign = 'center';
    ctx.fillText(g.label, gx, height - 8);
  });

  // Legend, top right.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(width - 150, 4, 10, 10);
  ctx.fillStyle = '#22302c';
  ctx.fillText('Income', width - 136, 13);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(width - 78, 4, 10, 10);
  ctx.fillStyle = '#22302c';
  ctx.fillText('Spending', width - 64, 13);
}

function roundBar(ctx, x, y, w, h) {
  if (h <= 0) return;
  const r = Math.min(4, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
}
