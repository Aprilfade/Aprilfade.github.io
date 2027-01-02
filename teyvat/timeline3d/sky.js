// A quiet, deterministic sky chart behind the WebGL scene. Repaint only on resize or a theme change.
export function paintSky(canvas, night) {
  const { clientWidth: w, clientHeight: h } = canvas;
  const ratio = Math.min(devicePixelRatio, 2, 4096 / Math.max(w, h));
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(ratio, ratio);
  let seed = 518;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const gold = night ? '#ffdf9b' : '#9e6824', white = night ? '#c9ebff' : '#ffffff';
  const radius = Math.max(420, w * .55);
  function star(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, length = i % 2 ? r * .26 : r;
      ctx.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length);
    }
    ctx.fill();
  }
  for (let n = 0; n < 105; n++) {
    const x = rand() * w, y = Math.min(h, 1080) * (.21 + rand() * .34) - x * .09;
    const r = 60 + rand() * 180;
    const haze = ctx.createRadialGradient(x, y, 0, x, y, r);
    haze.addColorStop(0, night ? ['#7a98f4', '#4acbd9', '#e2a6ff'][n % 3] : white);
    haze.addColorStop(1, 'transparent');
    ctx.globalAlpha = rand() * (night ? .054 : .18);
    ctx.fillStyle = haze;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  ctx.strokeStyle = gold;
  ctx.lineWidth = .85;
  for (const [x, y, r] of [[w * .5, radius * 1.01, radius], [.1 * w, -w * .28, .65 * w], [.97 * w, -.22 * w, .57 * w]]) {
    for (const offset of [0, 9, 29]) {
      ctx.globalAlpha = offset ? .14 : .25;
      ctx.beginPath();
      ctx.setLineDash(offset === 9 ? [1, 7] : []);
      ctx.arc(x, y, r + offset, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 44; i++) {
      const a = i * Math.PI / 22 + .05;
      const sx = x + Math.cos(a) * r, sy = y + Math.sin(a) * r;
      ctx.globalAlpha = .65;
      star(sx, sy, i % 3 ? 3 : 6, gold);
    }
  }
  ctx.setLineDash([]);
  for (let i = 0; i < w * h / 1020; i++) {
    const x = rand() * w, y = rand() * h, size = rand();
    const c = i % 4 ? white : gold;
    ctx.globalAlpha = .12 + rand() * .68;
    if (size > .968) {
      ctx.shadowColor = c;
      ctx.shadowBlur = 9;
      star(x, y, 2 + rand() * 4, c);
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(x, y, .2 + size * size * 1.06, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const [x, y, a] of [[.095, 164, -.21], [.88, 145, .55], [.055, 550, .15], [.82, 552, -.13]]) {
    ctx.save();
    ctx.translate(x * w, y);
    ctx.rotate(a);
    ctx.scale(w / 1450, w / 1450);
    ctx.strokeStyle = white;
    ctx.globalAlpha = .3;
    const points = [[-50, 4], [-8, 26], [39, -16], [77, 16], [144, 10], [109, -24], [77, 16]];
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(px, py);
    ctx.stroke();
    ctx.globalAlpha = .75;
    for (const [px, py] of points) star(px, py, px === 39 ? 6 : 3, px === 39 ? gold : white);
    ctx.restore();
  }
}
