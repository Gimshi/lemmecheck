function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut.trimEnd()}…`;
}

export function drawMonitorScreen(canvas, { tasks = [], dateLabel = '' }) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const done = tasks.filter((task) => task.done).length;
  const total = tasks.length;

  const background = ctx.createLinearGradient(0, 0, w, h);
  background.addColorStop(0, '#223027');
  background.addColorStop(0.55, '#1d2b22');
  background.addColorStop(1, '#18231c');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.82, h * 0.08, 0, w * 0.82, h * 0.08, w * 0.55);
  glow.addColorStop(0, 'rgba(173, 198, 151, 0.2)');
  glow.addColorStop(0.6, 'rgba(173, 198, 151, 0.05)');
  glow.addColorStop(1, 'rgba(173, 198, 151, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Top line
  ctx.save();
  try {
    ctx.letterSpacing = '4px';
  } catch {
    // Older canvas engines do not support tracking.
  }
  ctx.fillStyle = 'rgba(242, 237, 224, 0.62)';
  ctx.font = '600 20px "DM Sans Variable", "DM Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('TODAY', 58, 66);
  ctx.restore();

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(242, 237, 224, 0.5)';
  ctx.font = '500 20px "DM Sans Variable", "DM Sans", sans-serif';
  ctx.fillText(dateLabel.toUpperCase(), w - 58, 66);

  // Heading
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2ede0';
  ctx.font = '600 58px "Fraunces Variable", Georgia, serif';
  const heading = total === 0 ? 'A clear desk.' : `${done} of ${total} done`;
  ctx.fillText(heading, 56, 130);

  ctx.fillStyle = 'rgba(242, 237, 224, 0.58)';
  ctx.font = '450 25px "DM Sans Variable", "DM Sans", sans-serif';
  let subline = 'Click to add one small thing.';
  if (total > 0 && done === total) subline = 'All done for today. Rest easy.';
  else if (total > 0) subline = 'One small thing at a time.';
  ctx.fillText(subline, 58, 170);

  // Divider
  ctx.fillStyle = 'rgba(242, 237, 224, 0.13)';
  ctx.fillRect(58, 198, w - 116, 2);

  // Task rows
  const visible = tasks.slice(0, 4);
  ctx.font = '500 28px "DM Sans Variable", "DM Sans", sans-serif';
  visible.forEach((task, index) => {
    const baseline = 244 + index * 48;
    const cx = 72;
    const cy = baseline - 10;

    if (task.done) {
      ctx.fillStyle = '#d9a65f';
      ctx.beginPath();
      ctx.arc(cx, cy, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c2a21';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 5.5, cy + 0.5);
      ctx.lineTo(cx - 1.5, cy + 4.5);
      ctx.lineTo(cx + 6, cy - 4);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(242, 237, 224, 0.48)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 12.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    const text = fitText(ctx, task.text, w - 104 - 58 - 22);
    ctx.fillStyle = task.done ? 'rgba(242, 237, 224, 0.42)' : 'rgba(242, 237, 224, 0.94)';
    ctx.fillText(text, 104, baseline);

    if (task.done) {
      const textWidth = ctx.measureText(text).width;
      ctx.strokeStyle = 'rgba(242, 237, 224, 0.36)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(104, baseline - 9);
      ctx.lineTo(104 + textWidth, baseline - 9);
      ctx.stroke();
    }
  });

  if (total > 4) {
    ctx.fillStyle = 'rgba(242, 237, 224, 0.55)';
    ctx.font = '500 23px "DM Sans Variable", "DM Sans", sans-serif';
    ctx.fillText(`+ ${total - 4} more on the list`, 104, 430);
  }

  // Progress bar
  const barX = 58;
  const barY = h - 54;
  const barW = w - 116;
  const barH = 8;
  ctx.fillStyle = 'rgba(242, 237, 224, 0.13)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 4);
  ctx.fill();
  if (total > 0) {
    const ratio = done / total;
    ctx.fillStyle = '#d9a65f';
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(8, barW * ratio), barH, 4);
    ctx.fill();
  }
}
