// Живий прилад «авіагоризонт»: показує, як нахилений дрон.
// - небо (синє) і земля (коричнева) повертаються за креном (roll) і зсуваються за нахилом (pitch);
// - жовтий «літачок» посередині — це дрон, він завжди нерухомий;
// - кільце навколо зелене, коли «СТАБІЛЬНО», і червоне, коли ні.
// Python надсилає нові кути 4 рази на секунду, а JS плавно «доїжджає» до них 60 разів на секунду.

// Якщо на твоєму дроні нахил показується навпаки (ніс угору, а небо теж угору) — заміни 1 на -1
const PITCH_SIGN = 1;
const ROLL_SIGN = 1;

const SIZE = 240;                      // розмір приладу в пікселях
const DEG = Math.PI / 180;

let canvas = null, ctx = null, label = null;
let target = { roll: 0, pitch: 0 };    // куди треба доїхати
let shown = { roll: 0, pitch: 0 };     // що зараз намальовано
let stable = false;
let started = false;

function setup(root) {
  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:6px">
      <canvas></canvas>
      <div class="hz-label" style="font-size:13px;font-weight:600;color:#5E7391;font-variant-numeric:tabular-nums"></div>
    </div>`;
  canvas = root.querySelector('canvas');
  label = root.querySelector('.hz-label');
  const dpr = window.devicePixelRatio || 1;   // чіткість на Retina-екрані
  canvas.width = SIZE * dpr;
  canvas.height = SIZE * dpr;
  canvas.style.width = SIZE + 'px';
  canvas.style.height = SIZE + 'px';
  ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
}

function draw() {
  const c = SIZE / 2, R = SIZE / 2 - 10;
  const pxPerDeg = R / 40;                    // 40° нахилу — до краю приладу
  ctx.clearRect(0, 0, SIZE, SIZE);

  // ---------- Рухома частина: небо, земля, шкала нахилу ----------
  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(c, c);
  ctx.rotate(-ROLL_SIGN * shown.roll * DEG);
  ctx.translate(0, PITCH_SIGN * shown.pitch * pxPerDeg);

  const sky = ctx.createLinearGradient(0, -2 * R, 0, 0);
  sky.addColorStop(0, '#1C4F8F');
  sky.addColorStop(1, '#4A8FE7');
  ctx.fillStyle = sky;
  ctx.fillRect(-2 * R, -3 * R, 4 * R, 3 * R);
  const ground = ctx.createLinearGradient(0, 0, 0, 2 * R);
  ground.addColorStop(0, '#9A7B55');
  ground.addColorStop(1, '#5E4630');
  ctx.fillStyle = ground;
  ctx.fillRect(-2 * R, 0, 4 * R, 3 * R);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-2 * R, 0); ctx.lineTo(2 * R, 0); ctx.stroke();   // лінія горизонту

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 10px Montserrat, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1.5;
  for (let d = -30; d <= 30; d += 10) {       // риски кожні 10°
    if (d === 0) continue;
    const y = -d * pxPerDeg;
    const w = d % 20 === 0 ? 34 : 22;
    ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(w, y); ctx.stroke();
    ctx.fillText(Math.abs(d), w + 4, y);
  }
  ctx.restore();

  // ---------- Нерухома частина ----------
  // Шкала крену зверху і трикутник-покажчик
  ctx.save();
  ctx.translate(c, c);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
    const len = a % 30 === 0 ? 12 : 7;
    ctx.save();
    ctx.rotate(a * DEG);
    ctx.beginPath(); ctx.moveTo(0, -R + 2); ctx.lineTo(0, -R + 2 + len); ctx.stroke();
    ctx.restore();
  }
  ctx.rotate(-ROLL_SIGN * shown.roll * DEG);
  ctx.fillStyle = '#FFD447';
  ctx.beginPath(); ctx.moveTo(0, -R + 16); ctx.lineTo(-7, -R + 28); ctx.lineTo(7, -R + 28); ctx.closePath(); ctx.fill();
  ctx.restore();

  // Жовтий «літачок» — дрон
  ctx.save();
  ctx.translate(c, c);
  ctx.strokeStyle = '#FFD447';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-58, 0); ctx.lineTo(-20, 0); ctx.lineTo(-10, 10); ctx.lineTo(0, 0);
  ctx.lineTo(10, 10); ctx.lineTo(20, 0); ctx.lineTo(58, 0);
  ctx.stroke();
  ctx.fillStyle = '#FFD447';
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Кільце стану: зелене — СТАБІЛЬНО, червоне — ні
  ctx.beginPath();
  ctx.arc(c, c, R + 4, 0, Math.PI * 2);
  ctx.strokeStyle = stable ? '#16B877' : '#FF4D6D';
  ctx.lineWidth = 7;
  ctx.stroke();
}

function animate() {
  // Плавно наближаємося до нових кутів (20% відстані за кадр)
  shown.roll += (target.roll - shown.roll) * 0.2;
  shown.pitch += (target.pitch - shown.pitch) * 0.2;
  draw();
  requestAnimationFrame(animate);
}

export function renderHorizon(root, args) {
  if (!canvas) setup(root);
  target = { roll: Number(args.roll) || 0, pitch: Number(args.pitch) || 0 };
  stable = Boolean(args.stable);
  const sign = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1);
  label.textContent = `крен ${sign(target.roll)}° · нахил ${sign(target.pitch)}°`;
  if (!started) {
    started = true;
    requestAnimationFrame(animate);
  }
}
