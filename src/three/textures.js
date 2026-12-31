import * as THREE from 'three';

function mulberry32(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawFloorWood(ctx, w, h) {
  const rnd = mulberry32(17);
  const cols = 7;
  const cw = w / cols;

  for (let i = 0; i < cols; i += 1) {
    const x = i * cw;
    const hue = 25 + rnd() * 6;
    const sat = 38 + rnd() * 9;
    const light = 33 + rnd() * 9;
    ctx.fillStyle = `hsl(${hue} ${sat}% ${light}%)`;
    ctx.fillRect(x, 0, cw + 1, h);

    const band = ctx.createLinearGradient(x, 0, x + cw, 0);
    band.addColorStop(0, 'rgba(28,14,7,0.16)');
    band.addColorStop(0.22, 'rgba(255,222,176,0.06)');
    band.addColorStop(0.68, 'rgba(255,222,176,0.025)');
    band.addColorStop(1, 'rgba(28,14,7,0.18)');
    ctx.fillStyle = band;
    ctx.fillRect(x, 0, cw, h);

    for (let line = 0; line < 30; line += 1) {
      const gx = x + 4 + rnd() * (cw - 8);
      const amp = 2 + rnd() * 7;
      const freq = 1 + rnd() * 2.2;
      const phase = rnd() * Math.PI * 2;
      ctx.beginPath();
      for (let y = 0; y <= h; y += 16) {
        const px =
          gx +
          Math.sin((y / h) * Math.PI * 2 * freq + phase) * amp +
          Math.sin((y / h) * Math.PI * 4 * freq + phase * 2) * 1.1;
        if (y === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.strokeStyle =
        rnd() > 0.48
          ? `rgba(43,23,10,${0.04 + rnd() * 0.085})`
          : `rgba(255,214,160,${0.025 + rnd() * 0.045})`;
      ctx.lineWidth = 0.6 + rnd() * 1.5;
      ctx.stroke();
    }

    const knots = 1 + Math.floor(rnd() * 2);
    for (let k = 0; k < knots; k += 1) {
      const cx = x + cw * (0.24 + rnd() * 0.52);
      const cy = rnd() * h;
      const radius = 4 + rnd() * 8;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, 1.8 + rnd() * 1.1);
      ctx.fillStyle = 'rgba(50,27,12,0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      for (let ring = 1; ring <= 3; ring += 1) {
        ctx.strokeStyle = `rgba(45,24,11,${0.17 - ring * 0.03})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, radius + ring * 4.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    const joints = 1 + Math.floor(rnd() * 2);
    for (let j = 0; j < joints; j += 1) {
      const y = rnd() * h;
      ctx.fillStyle = 'rgba(32,17,8,0.5)';
      ctx.fillRect(x, y, cw, 3);
      ctx.fillStyle = 'rgba(255,220,170,0.07)';
      ctx.fillRect(x, y + 3, cw, 2);
    }
  }

  for (let i = 0; i <= cols; i += 1) {
    const x = i * cw;
    ctx.fillStyle = 'rgba(30,16,8,0.56)';
    ctx.fillRect(x - 2, 0, 4, h);
    ctx.fillStyle = 'rgba(255,220,170,0.08)';
    ctx.fillRect(x + 2, 0, 2, h);
  }
}

function drawWoodBoard(ctx, w, h) {
  const rnd = mulberry32(31);
  const base = ctx.createLinearGradient(0, 0, w, 0);
  base.addColorStop(0, '#8e5a34');
  base.addColorStop(0.3, '#a66e43');
  base.addColorStop(0.6, '#9a633a');
  base.addColorStop(1, '#87542f');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  for (let line = 0; line < 95; line += 1) {
    const gx = rnd() * w;
    const amp = 2 + rnd() * 9;
    const freq = 0.6 + rnd() * 2.2;
    const phase = rnd() * Math.PI * 2;
    ctx.beginPath();
    for (let y = -8; y <= h + 8; y += 12) {
      const px = gx + Math.sin((y / h) * Math.PI * 2 * freq + phase) * amp;
      if (y === -8) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.strokeStyle =
      rnd() > 0.45
        ? `rgba(58,31,14,${0.045 + rnd() * 0.08})`
        : `rgba(255,216,164,${0.03 + rnd() * 0.05})`;
    ctx.lineWidth = 0.6 + rnd() * 1.8;
    ctx.stroke();
  }

  for (let k = 0; k < 3; k += 1) {
    const cx = w * (0.15 + rnd() * 0.7);
    const cy = h * (0.1 + rnd() * 0.8);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(0.75, 1.9);
    ctx.fillStyle = 'rgba(53,28,12,0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, 7 + rnd() * 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(48,25,11,0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPlaster(ctx, w, h) {
  const rnd = mulberry32(53);
  ctx.fillStyle = '#d8d0c1';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 9; i += 1) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 50 + rnd() * 110;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, rnd() > 0.5 ? 'rgba(255,248,232,0.10)' : 'rgba(88,77,60,0.055)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let i = 0; i < 2400; i += 1) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(70,60,45,0.035)' : 'rgba(255,250,238,0.045)';
    const s = 0.8 + rnd() * 1.6;
    ctx.fillRect(rnd() * w, rnd() * h, s, s);
  }
}

function drawFloral(ctx, w, h) {
  const rnd = mulberry32(71);
  ctx.fillStyle = '#ebe4d5';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 200; i += 1) {
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(116,104,82,0.035)' : 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    const y = rnd() * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + (rnd() - 0.5) * 4);
    ctx.stroke();
  }

  const petals = ['#b46a50', '#c78f55', '#bd775d', '#9c8d68', '#a85f48'];
  const leaves = ['#747b5c', '#687153', '#838a68'];
  const cell = w / 4;

  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const cx = col * cell + cell * 0.5 + (rnd() - 0.5) * 26;
      const cy = row * cell + cell * 0.5 + (rnd() - 0.5) * 26;
      const flip = rnd() > 0.5 ? 1 : -1;
      const color = petals[Math.floor(rnd() * petals.length)];
      const leafColor = leaves[Math.floor(rnd() * leaves.length)];

      ctx.strokeStyle = '#737a5c';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy + 26);
      ctx.quadraticCurveTo(cx - 6 * flip, cy + 8, cx - 2 * flip, cy - 10);
      ctx.stroke();

      for (let leaf = 0; leaf < 2; leaf += 1) {
        ctx.save();
        ctx.translate(cx - 3 * flip + leaf * 6 * flip, cy + 8 - leaf * 13);
        ctx.rotate((leaf === 0 ? -0.85 : 0.8) * flip);
        ctx.fillStyle = leafColor;
        ctx.beginPath();
        ctx.ellipse(0, -7, 4.6, 9.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const fx = cx - 2 * flip;
      const fy = cy - 14;
      ctx.fillStyle = color;
      for (let petal = 0; petal < 5; petal += 1) {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate((petal / 5) * Math.PI * 2 + 0.25);
        ctx.beginPath();
        ctx.ellipse(0, -7.2, 4.5, 7.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#d2a454';
      ctx.beginPath();
      ctx.arc(fx, fy, 3.4, 0, Math.PI * 2);
      ctx.fill();

      if (rnd() > 0.38) {
        ctx.fillStyle = petals[Math.floor(rnd() * petals.length)];
        ctx.beginPath();
        ctx.arc(cx + 14 * flip, cy - 1, 3.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7d8262';
        ctx.beginPath();
        ctx.arc(cx + 14 * flip, cy + 4, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  for (let i = 0; i < 700; i += 1) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(80,68,50,0.035)' : 'rgba(255,252,244,0.06)';
    ctx.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
  }
}

function drawLinen(ctx, w, h) {
  const rnd = mulberry32(89);
  ctx.fillStyle = '#e8e0d0';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 64; i += 1) {
    const p = (i / 64) * w;
    ctx.fillStyle = i % 2 ? 'rgba(110,96,74,0.035)' : 'rgba(255,255,255,0.07)';
    ctx.fillRect(p, 0, 1.5, h);
    ctx.fillRect(0, p, w, 1.5);
  }
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(90,76,56,0.035)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
  }
}

function drawFabric(ctx, w, h, dark = false) {
  const rnd = mulberry32(dark ? 113 : 101);
  const gradient = ctx.createLinearGradient(0, 0, w, h);
  if (dark) {
    gradient.addColorStop(0, '#4b5a3b');
    gradient.addColorStop(0.5, '#3f4e32');
    gradient.addColorStop(1, '#4a5a3a');
  } else {
    gradient.addColorStop(0, '#5a6845');
    gradient.addColorStop(0.5, '#4c5c3a');
    gradient.addColorStop(1, '#586643');
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += 4) {
    ctx.fillStyle = 'rgba(20,30,14,0.07)';
    ctx.fillRect(0, y, w, 1.4);
    ctx.fillStyle = 'rgba(230,236,205,0.03)';
    ctx.fillRect(0, y + 2, w, 1);
  }
  for (let x = 0; x < w; x += 6) {
    ctx.fillStyle = 'rgba(20,30,14,0.035)';
    ctx.fillRect(x, 0, 1, h);
  }
  for (let i = 0; i < 1000; i += 1) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(15,25,10,0.05)' : 'rgba(230,238,205,0.04)';
    ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
  }
}

function drawSkyDay(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f8f4e5');
  sky.addColorStop(0.35, '#e2ecd7');
  sky.addColorStop(0.68, '#bcd1af');
  sky.addColorStop(1, '#86a27a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.25, h * 0.2, 0, w * 0.25, h * 0.2, w * 0.42);
  glow.addColorStop(0, 'rgba(255,246,214,0.75)');
  glow.addColorStop(0.55, 'rgba(255,246,214,0.22)');
  glow.addColorStop(1, 'rgba(255,246,214,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
}

function drawSkyEvening(ctx, w, h) {
  const rnd = mulberry32(701);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2a2546');
  sky.addColorStop(0.3, '#63365c');
  sky.addColorStop(0.48, '#b9554f');
  sky.addColorStop(0.6, '#f09356');
  sky.addColorStop(0.75, '#f8c680');
  sky.addColorStop(1, '#f0d29b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // A few early stars high in the sky.
  for (let i = 0; i < 40; i += 1) {
    const x = rnd() * w;
    const y = rnd() * h * 0.3;
    ctx.fillStyle = `rgba(255, 236, 220, ${0.2 + rnd() * 0.5})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.7 + rnd() * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Low sun and its glow.
  const gx = w * 0.3;
  const gy = h * 0.6;
  const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, w * 0.44);
  glow.addColorStop(0, 'rgba(255, 238, 196, 0.95)');
  glow.addColorStop(0.16, 'rgba(255, 198, 124, 0.62)');
  glow.addColorStop(0.52, 'rgba(255, 140, 90, 0.2)');
  glow.addColorStop(1, 'rgba(255, 140, 90, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255, 247, 222, 0.96)';
  ctx.beginPath();
  ctx.arc(gx, gy, w * 0.046, 0, Math.PI * 2);
  ctx.fill();

  // Long sunset cloud streaks.
  for (let i = 0; i < 12; i += 1) {
    const y = h * (0.3 + rnd() * 0.38);
    const band = ctx.createLinearGradient(0, y - 14, 0, y + 18);
    band.addColorStop(0, 'rgba(255, 170, 120, 0)');
    band.addColorStop(0.45, `rgba(78, 42, 78, ${0.16 + rnd() * 0.14})`);
    band.addColorStop(0.75, `rgba(255, 186, 130, ${0.1 + rnd() * 0.12})`);
    band.addColorStop(1, 'rgba(255, 170, 120, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, y - 18, w, 36);
  }
}

function drawSkyNight(ctx, w, h) {
  const rnd = mulberry32(719);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#050a17');
  sky.addColorStop(0.3, '#0c1730');
  sky.addColorStop(0.55, '#16294b');
  sky.addColorStop(0.78, '#22385f');
  sky.addColorStop(1, '#2b4168');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Stars, with a few brighter ones.
  for (let i = 0; i < 260; i += 1) {
    const x = rnd() * w;
    const y = rnd() * h * 0.8;
    const bright = rnd();
    ctx.fillStyle = `rgba(228, 238, 255, ${0.22 + bright * 0.72})`;
    ctx.beginPath();
    ctx.arc(x, y, bright > 0.93 ? 2.1 : 0.7 + rnd() * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Moon with a soft halo.
  const mx = w * 0.32;
  const my = h * 0.4;
  const halo = ctx.createRadialGradient(mx, my, 0, mx, my, w * 0.3);
  halo.addColorStop(0, 'rgba(196, 216, 255, 0.55)');
  halo.addColorStop(0.3, 'rgba(140, 172, 234, 0.18)');
  halo.addColorStop(1, 'rgba(120, 150, 220, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#f3f6ff';
  ctx.beginPath();
  ctx.arc(mx, my, w * 0.052, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190, 204, 230, 0.55)';
  [
    [-0.016, -0.012, 0.015],
    [0.018, 0.012, 0.011],
    [-0.004, 0.024, 0.009],
    [0.024, -0.022, 0.008],
  ].forEach(([dx, dy, r]) => {
    ctx.beginPath();
    ctx.arc(mx + dx * w, my + dy * w, r * w, 0, Math.PI * 2);
    ctx.fill();
  });

  // Thin clouds drifting across the moonlit sky.
  for (let i = 0; i < 9; i += 1) {
    const y = h * (0.36 + rnd() * 0.36);
    const band = ctx.createLinearGradient(0, y - 16, 0, y + 20);
    band.addColorStop(0, 'rgba(44, 64, 104, 0)');
    band.addColorStop(0.5, `rgba(58, 80, 124, ${0.14 + rnd() * 0.14})`);
    band.addColorStop(1, 'rgba(44, 64, 104, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, y - 20, w, 40);
  }
}

function drawKeyboard(ctx, w, h) {
  ctx.fillStyle = '#d5cfc3';
  ctx.fillRect(0, 0, w, h);
  const margin = 12;
  const rowH = (h - margin * 2) / 4;

  const drawKey = (x, y, kw, kh) => {
    ctx.fillStyle = 'rgba(96,86,70,0.28)';
    roundRect(ctx, x, y + 2, kw, kh, 5);
    ctx.fill();
    ctx.fillStyle = '#f1ede4';
    roundRect(ctx, x, y, kw, kh, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    roundRect(ctx, x + 3, y + 2, kw - 6, kh * 0.34, 3);
    ctx.fill();
  };

  const keyW = (w - margin * 2 - 12 * 4) / 13;
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 13; col += 1) {
      drawKey(
        margin + col * (keyW + 4),
        margin + row * rowH + 2,
        keyW,
        rowH - 7,
      );
    }
  }

  let x = margin;
  const bottomY = margin + 3 * rowH + 2;
  const bottomH = rowH - 7;
  for (let col = 0; col < 4; col += 1) {
    drawKey(x, bottomY, keyW, bottomH);
    x += keyW + 4;
  }
  drawKey(x, bottomY, keyW * 4 + 12, bottomH);
  x += keyW * 4 + 16;
  for (let col = 0; col < 4; col += 1) {
    drawKey(x, bottomY, keyW, bottomH);
    x += keyW + 4;
  }
}

function drawArtA(ctx, w, h) {
  ctx.fillStyle = '#eee5d5';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d68c60';
  ctx.beginPath();
  ctx.arc(w * 0.68, h * 0.29, w * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#657255';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.8);
  ctx.quadraticCurveTo(w * 0.34, h * 0.58, w * 0.58, h * 0.77);
  ctx.quadraticCurveTo(w * 0.8, h * 0.9, w, h * 0.68);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#40503d';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.9);
  ctx.quadraticCurveTo(w * 0.42, h * 0.75, w * 0.74, h * 0.9);
  ctx.quadraticCurveTo(w * 0.88, h * 0.94, w, h * 0.84);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c8a26e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(w * 0.3, h * 0.52, w * 0.17, Math.PI, 0);
  ctx.stroke();
}

function drawArtB(ctx, w, h) {
  ctx.fillStyle = '#2e3e34';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#eee3cc';
  ctx.beginPath();
  ctx.arc(w * 0.62, h * 0.34, w * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e3e34';
  ctx.beginPath();
  ctx.arc(w * 0.69, h * 0.3, w * 0.15, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i += 1) {
    ctx.strokeStyle = `rgba(238,227,204,${0.35 - i * 0.06})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.14, h * (0.56 + i * 0.075));
    ctx.quadraticCurveTo(w * 0.46, h * (0.48 + i * 0.075), w * 0.86, h * (0.6 + i * 0.06));
    ctx.stroke();
  }
  ctx.fillStyle = '#53674c';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.86);
  ctx.quadraticCurveTo(w * 0.3, h * 0.76, w * 0.54, h * 0.88);
  ctx.quadraticCurveTo(w * 0.8, h * 0.98, w, h * 0.83);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
}

function drawArtC(ctx, w, h) {
  ctx.fillStyle = '#e7ddca';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#6c7658';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.48, h * 0.78);
  ctx.quadraticCurveTo(w * 0.42, h * 0.5, w * 0.58, h * 0.2);
  ctx.stroke();

  const leaf = (x, y, angle, color, scale = 1) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, -18 * scale, 11 * scale, 24 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  leaf(w * 0.5, h * 0.56, -0.9, '#73805f');
  leaf(w * 0.5, h * 0.46, 0.8, '#59684c');
  leaf(w * 0.53, h * 0.36, -0.85, '#b27255', 0.85);
  leaf(w * 0.55, h * 0.28, 0.7, '#8a8e66', 0.75);
  ctx.fillStyle = '#b97859';
  ctx.beginPath();
  ctx.ellipse(w * 0.48, h * 0.84, w * 0.19, h * 0.105, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#caa16f';
  ctx.beginPath();
  ctx.ellipse(w * 0.48, h * 0.795, w * 0.16, h * 0.025, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------------------
// Height maps (grayscale, no color space). They feed bumpMap slots.
// ---------------------------------------------------------------------------

function drawPlasterBump(ctx, w, h) {
  const rnd = mulberry32(601);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 26; i += 1) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 40 + rnd() * 90;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, rnd() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)');
    glow.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let i = 0; i < 1400; i += 1) {
    const x = rnd() * w;
    const y = rnd() * h;
    const angle = (rnd() - 0.5) * 0.9;
    const len = 8 + rnd() * 34;
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.lineWidth = 0.7 + rnd() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(angle) * len * 0.5 + (rnd() - 0.5) * 8,
      y + Math.sin(angle) * len * 0.5 + (rnd() - 0.5) * 8,
      x + Math.cos(angle) * len,
      y + Math.sin(angle) * len,
    );
    ctx.stroke();
  }

  for (let i = 0; i < 5000; i += 1) {
    const v = 90 + Math.floor(rnd() * 76);
    ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

function drawWoodBump(ctx, w, h) {
  const rnd = mulberry32(613);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);

  for (let line = 0; line < 120; line += 1) {
    const gx = rnd() * w;
    const amp = 2 + rnd() * 9;
    const freq = 0.6 + rnd() * 2.2;
    const phase = rnd() * Math.PI * 2;
    ctx.beginPath();
    for (let y = -8; y <= h + 8; y += 10) {
      const px = gx + Math.sin((y / h) * Math.PI * 2 * freq + phase) * amp;
      if (y === -8) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.strokeStyle =
      rnd() > 0.5
        ? `rgba(0,0,0,${0.06 + rnd() * 0.14})`
        : `rgba(255,255,255,${0.05 + rnd() * 0.12})`;
    ctx.lineWidth = 0.7 + rnd() * 2.1;
    ctx.stroke();
  }

  for (let k = 0; k < 5; k += 1) {
    const cx = w * (0.12 + rnd() * 0.76);
    const cy = h * (0.08 + rnd() * 0.84);
    const r = 7 + rnd() * 8;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(0.75, 1.9);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 2;
    for (let ring = 1; ring <= 2; ring += 1) {
      ctx.beginPath();
      ctx.arc(0, 0, r + ring * 9, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawFloorBump(ctx, w, h) {
  const rnd = mulberry32(631);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);
  const cols = 7;
  const cw = w / cols;

  for (let i = 0; i < cols; i += 1) {
    const x = i * cw;
    const shade = 108 + Math.floor(rnd() * 40);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(x, 0, cw, h);
    for (let line = 0; line < 26; line += 1) {
      const gx = x + 4 + rnd() * (cw - 8);
      const amp = 2 + rnd() * 6;
      const freq = 1 + rnd() * 2;
      const phase = rnd() * Math.PI * 2;
      ctx.beginPath();
      for (let y = 0; y <= h; y += 14) {
        const px = gx + Math.sin((y / h) * Math.PI * 2 * freq + phase) * amp;
        if (y === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.strokeStyle =
        rnd() > 0.5
          ? `rgba(0,0,0,${0.05 + rnd() * 0.11})`
          : `rgba(255,255,255,${0.04 + rnd() * 0.09})`;
      ctx.lineWidth = 0.7 + rnd() * 1.6;
      ctx.stroke();
    }
    const joints = 1 + Math.floor(rnd() * 2);
    for (let j = 0; j < joints; j += 1) {
      const y = rnd() * h;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x, y, cw, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x, y + 4, cw, 2);
    }
  }

  for (let i = 0; i <= cols; i += 1) {
    const x = i * cw;
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(x - 2, 0, 5, h);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x + 3, 0, 2, h);
  }
}

function drawWeaveBump(ctx, w, h) {
  const rnd = mulberry32(647);
  ctx.fillStyle = '#7c7c7c';
  ctx.fillRect(0, 0, w, h);
  const step = 6;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const over = (Math.floor(x / step) + Math.floor(y / step)) % 2 === 0;
      ctx.fillStyle = over ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.2)';
      if (over) ctx.fillRect(x, y, step, step * 0.62);
      else ctx.fillRect(x, y, step * 0.62, step);
    }
  }
  for (let i = 0; i < 18; i += 1) {
    const y = rnd() * h;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, w, 2 + rnd() * 5);
  }
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
  }
}

function drawRug(ctx, w, h) {
  const rnd = mulberry32(677);
  ctx.fillStyle = '#a5715a';
  ctx.fillRect(0, 0, w, h);

  const band = (inset, thickness, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  };
  band(w * 0.03, w * 0.028, '#5c674c');
  band(w * 0.052, w * 0.008, '#e3d2b4');
  band(w * 0.066, w * 0.012, '#8a5a48');
  band(w * 0.086, w * 0.006, '#e3d2b4');

  // Diamond medallions in the field.
  const drawDiamond = (cx, cy, size, fill, inner) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = fill;
    ctx.fillRect(-size, -size, size * 2, size * 2);
    if (inner) {
      ctx.fillStyle = inner;
      ctx.fillRect(-size * 0.48, -size * 0.48, size * 0.96, size * 0.96);
    }
    ctx.restore();
  };

  const cols = 3;
  const rows = 4;
  const fieldL = w * 0.13;
  const fieldR = w * 0.87;
  const fieldT = h * 0.13;
  const fieldB = h * 0.87;
  const cellW = (fieldR - fieldL) / cols;
  const cellH = (fieldB - fieldT) / rows;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cx = fieldL + cellW * (c + 0.5);
      const cy = fieldT + cellH * (r + 0.5);
      const big = Math.min(cellW, cellH) * 0.3;
      drawDiamond(cx, cy, big, '#e3d2b4', '#5c674c');
      drawDiamond(cx, cy, big * 0.42, '#c48d68', null);
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        drawDiamond(
          cx + Math.cos(a) * big * 1.5,
          cy + Math.sin(a) * big * 1.5,
          big * 0.22,
          '#8a5a48',
          '#e3d2b4',
        );
      }
    }
  }

  // Woven weft lines.
  for (let y = 0; y < h; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(40,24,16,0.08)' : 'rgba(255,238,214,0.05)';
    ctx.fillRect(0, y, w, 1.5);
  }
  for (let x = 0; x < w; x += 6) {
    ctx.fillStyle = 'rgba(40,24,16,0.035)';
    ctx.fillRect(x, 0, 1, h);
  }
  for (let i = 0; i < 2600; i += 1) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(30,18,10,0.07)' : 'rgba(255,236,208,0.06)';
    ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 2, 1.5);
  }
}

export function createTextures(renderer) {
  const all = [];
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const make = (w, h, draw, { srgb = true } = {}) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    draw(ctx, w, h);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = anisotropy;
    texture.needsUpdate = true;
    all.push(texture);
    return texture;
  };

  const repeat = (texture, x, y) => {
    const clone = texture.clone();
    clone.wrapS = THREE.RepeatWrapping;
    clone.wrapT = THREE.RepeatWrapping;
    clone.repeat.set(x, y);
    clone.anisotropy = anisotropy;
    clone.needsUpdate = true;
    all.push(clone);
    return clone;
  };

  const base = {
    floor: make(1024, 1024, drawFloorWood),
    wood: make(512, 512, drawWoodBoard),
    plaster: make(1024, 1024, drawPlaster),
    floral: make(1024, 1024, drawFloral),
    linen: make(512, 512, drawLinen),
    olive: make(512, 512, (ctx, w, h) => drawFabric(ctx, w, h, false)),
    curtain: make(512, 512, (ctx, w, h) => drawFabric(ctx, w, h, true)),
    rug: make(1024, 1024, drawRug),
    skyDay: make(1024, 1024, drawSkyDay),
    skyEvening: make(1024, 1024, drawSkyEvening),
    skyNight: make(1024, 1024, drawSkyNight),
    keyboard: make(512, 128, drawKeyboard),
    artA: make(256, 320, drawArtA),
    artB: make(256, 320, drawArtB),
    artC: make(256, 320, drawArtC),
    plasterBump: make(512, 512, drawPlasterBump, { srgb: false }),
    woodBump: make(512, 512, drawWoodBump, { srgb: false }),
    floorBump: make(1024, 1024, drawFloorBump, { srgb: false }),
    weaveBump: make(256, 256, drawWeaveBump, { srgb: false }),
  };

  const uses = {
    floor: repeat(base.floor, 2.2, 2.2),
    woodDesk: repeat(base.wood, 1.9, 2.1),
    woodShelf: repeat(base.wood, 1.1, 1.4),
    plaster: repeat(base.plaster, 2.2, 1.7),
    floralDuvet: repeat(base.floral, 1.55, 1.3),
    floralPillow: repeat(base.floral, 1.0, 0.85),
    linen: repeat(base.linen, 2.2, 2.2),
    olive: repeat(base.olive, 2.2, 2.0),
    curtain: repeat(base.curtain, 1.3, 1.6),
    rug: repeat(base.rug, 1, 1),
    plasterBump: repeat(base.plasterBump, 2.2, 1.7),
    woodDeskBump: repeat(base.woodBump, 1.9, 2.1),
    woodShelfBump: repeat(base.woodBump, 1.1, 1.4),
    floorBump: repeat(base.floorBump, 2.2, 2.2),
    linenBump: repeat(base.weaveBump, 3.4, 3.4),
    oliveBump: repeat(base.weaveBump, 2.2, 2.0),
    curtainBump: repeat(base.weaveBump, 1.8, 2.2),
    rugBump: repeat(base.weaveBump, 9, 11),
  };

  return {
    ...base,
    uses,
    dispose() {
      all.forEach((texture) => texture.dispose());
    },
  };
}
