// Windrest sky painter and seeded random source, shared by both island views.
function randomSource(seed) {
  let state = seed;
  return (min = 0, max = 1) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return min + (max - min) * (state / 4294967296);
  };
}

export function paintSky(canvas, width, height, dpr) {
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const random = randomSource(3012);
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  for (const [v, c] of [[0, '#459bd2'], [0.34, '#86d9ed'], [0.62, '#def7f4'],
    [0.73, '#fff7d5'], [1, '#91d2ea']]) gradient.addColorStop(v, c);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  const sun = ctx.createRadialGradient(width * 0.24, height * 0.31, 0,
    width * 0.24, height * 0.31, height * 0.72);
  sun.addColorStop(0, '#fffad456');
  sun.addColorStop(1, '#fffff000');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, width, height);

  function stroke(x, y, len, h, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.57, y + h, x + len, y - h * 0.32);
    ctx.quadraticCurveTo(x + len * 0.63, y + h * 0.63, x, y);
    ctx.fill();
  }
  function cloud(x, y, w, h, fill) {
    ctx.beginPath();
    ctx.fillStyle = fill;
    ctx.moveTo(x, y);
    const parts = Math.round(random(8, 15));
    let last = y;
    for (let i = 1; i <= parts; i++) {
      const t = i / parts, dt = w / parts;
      const cx = x + w * t;
      const next = y - h * Math.sin(t * Math.PI) * random(0.24, 0.68);
      const top = Math.min(last, next) - random(0.16, 0.461) * h * Math.sin((i - 0.5) / parts * Math.PI);
      ctx.bezierCurveTo(cx - dt * 0.902, top, cx - dt * 0.186, top, cx, next);
      last = next;
    }
    ctx.quadraticCurveTo(x + w / 2, y + h * 0.12, x, y);
    ctx.fill();
  }

  for (let i = 0; i < 16; i++) {
    const x = random(-0.31, 0.94) * width, y = random(0.134, 0.646) * height;
    stroke(x, y, random(0.14, 0.459) * width, random(0.024, 0.083) * height, '#fffdf835');
  }
  for (let i = 0; i < 35; i++) {
    const x = random(-0.24, 1.06) * width, y = random(0.306, 0.785) * height;
    cloud(x, y, random(0.09, 0.34) * width, random(0.013, 0.072) * height, '#fffff957');
  }
  for (const [x, y, w, h] of [[-0.184, 0.583, 0.493, 0.165], [0.7, 0.51, 0.548, 0.193],
    [-0.242, 0.69, 0.67, 0.21], [0.627, 0.702, 0.571, 0.219]]) {
    cloud(x * width, y * height, w * width, h * height, '#fffef9bb');
  }

  // Tiny distant spires are silhouettes on the horizon.
  function spire(x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.17;
      const h = random(0.13, 0.62) * (1 - a * a);
      ctx.lineTo(a - 0.108, 0);
      ctx.lineTo(a, -h);
      ctx.lineTo(a + 0.117, 0);
    }
    for (const p of [[1, 0], [0.42, 0.49], [0.3, 0.401], [0.045, 1.27],
      [-0.148, 0.67], [-0.272, 0.811], [-0.59, 0.26], [-0.643, 0.432]]) ctx.lineTo(...p);
    ctx.fillStyle = '#69b4ca66';
    ctx.fill();
    ctx.restore();
  }
  if (width > height) {
    for (const [x, y, s] of [[0.156, 0.521, 0.061], [0.215, 0.562, 0.022],
      [0.832, 0.385, 0.041], [0.881, 0.351, 0.013]]) spire(x * width, height * y, height * s);
  }
  for (let i = 0; i < 28; i++) {
    const x = random(-0.34, 0.97) * width, y = random(0.726, 1.16) * height;
    cloud(x, y, random(0.21, 0.604) * width, height * random(0.084, 0.223),
      i % 3 ? '#fffef28f' : '#b3e8f757');
  }
  for (let i = 0; i < 18; i++) {
    stroke(random(-0.1, 1) * width, random(0.565, 1.025) * height,
      random(0.07, 0.398) * width, height * random(0.004, 0.029), '#ffffffa6');
  }

  for (const [x, y, s, a] of [[0.204, 0.339, 1, -0.28], [0.237, 0.316, 0.766, 0.1],
    [0.219, 0.294, 0.52, -0.07], [0.76, 0.251, 1, 0.16], [0.79, 0.269, 0.566, -0.16]]) {
    if (width < height * 0.955) continue;
    ctx.save();
    ctx.translate(x * width, y * height);
    ctx.rotate(a);
    const u = Math.min(width, height) * s * 0.00126;
    ctx.scale(u, u);
    ctx.beginPath();
    ctx.moveTo(-17, -6);
    ctx.quadraticCurveTo(-4, -5, 0, 0);
    ctx.quadraticCurveTo(4, -6, 14, -6);
    ctx.quadraticCurveTo(4, -2, 0, 4);
    ctx.quadraticCurveTo(-7, -3, -17, -6);
    ctx.fillStyle = '#fffff4';
    ctx.fill();
    ctx.restore();
  }
}
