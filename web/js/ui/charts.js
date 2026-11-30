// Живі графіки дрона за останні 10 секунд (малюємо самі, на <canvas>, без бібліотек):
// 1) кути: крен і нахил, °;
// 2) гіроскоп X, Y, Z, °/с, і пунктирні межі «поріг +» / «поріг −».
// Нові точки приходять від дрона — графіки перемальовуються кілька разів на секунду.

const COLORS = {
  roll: '#1E6BFF', pitch: '#00B8D9',
  gx: '#1E6BFF', gy: '#00B8D9', gz: '#FF8A3D',
  grid: '#E4EBF4', axis: '#5E7391', limit: '#9DB0C8',
};
const HEIGHT = 230;

let last = null;            // останні дані — щоб перемалювати при зміні ширини

function build(root) {
  root.innerHTML = `
    <style>
      .ch-wrap { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
      @media (max-width: 640px) { .ch-wrap { grid-template-columns: 1fr; } }
      .ch-card { background: #fff; border: 1px solid #D3DDEA; border-radius: 10px; padding: 10px 12px 6px; }
      .ch-title { font-size: 13px; font-weight: 700; color: #0F2A4A; margin-bottom: 2px; }
      .ch-legend { font-size: 11px; color: #5E7391; display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 4px; }
      .ch-legend i { display: inline-block; width: 14px; height: 3px; border-radius: 2px; vertical-align: middle; margin-right: 4px; }
      canvas { display: block; width: 100%; }
    </style>
    <div class="ch-wrap">
      <div class="ch-card">
        <div class="ch-title">Кути, °</div>
        <div class="ch-legend"><span><i style="background:${COLORS.roll}"></i>крен</span><span><i style="background:${COLORS.pitch}"></i>нахил</span></div>
        <canvas id="angles"></canvas>
      </div>
      <div class="ch-card">
        <div class="ch-title">Гіроскоп, °/с</div>
        <div class="ch-legend"><span><i style="background:${COLORS.gx}"></i>X</span><span><i style="background:${COLORS.gy}"></i>Y</span>
          <span><i style="background:${COLORS.gz}"></i>Z</span><span><i style="background:${COLORS.limit}"></i>межі стабільності</span></div>
        <canvas id="gyro"></canvas>
      </div>
    </div>`;
  new ResizeObserver(() => { if (last) drawAll(root, last); }).observe(root);
}

// Малює один графік. series = [{values, color}], limits = числа для пунктирних ліній
function drawChart(canvas, t, series, limits = []) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 300;
  canvas.width = w * dpr;
  canvas.height = HEIGHT * dpr;
  canvas.style.height = HEIGHT + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const pad = { l: 36, r: 8, t: 8, b: 22 };
  const pw = w - pad.l - pad.r, ph = HEIGHT - pad.t - pad.b;

  // Межі по осі Y: щоб влізли всі лінії і пороги, плюс трохи запасу
  let lo = Infinity, hi = -Infinity;
  for (const s of series) for (const v of s.values) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (const v of limits) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  if (!isFinite(lo)) { lo = -1; hi = 1; }
  const span = Math.max(hi - lo, 2);
  lo -= span * 0.1; hi += span * 0.1;

  const x = (sec) => pad.l + ((sec + 10) / 10) * pw;        // −10 с … 0 с
  const y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * ph;

  // Сітка і підписи
  ctx.font = '10px Montserrat, sans-serif';
  ctx.fillStyle = COLORS.axis;
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const v = lo + (hi - lo) * (i / 4);
    ctx.beginPath(); ctx.moveTo(pad.l, y(v)); ctx.lineTo(w - pad.r, y(v)); ctx.stroke();
    ctx.fillText(String(Math.round(v) || 0), pad.l - 4, y(v));   // || 0 — щоб не було «-0»
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let s = -10; s <= 0; s += 2) {
    ctx.textAlign = s === 0 ? 'right' : 'center';   // «зараз» — притиснуто до правого краю
    ctx.fillText(s === 0 ? 'зараз' : `${s} с`, x(s), HEIGHT - pad.b + 6);
  }

  // Пунктирні пороги
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = COLORS.limit;
  for (const v of limits) { ctx.beginPath(); ctx.moveTo(pad.l, y(v)); ctx.lineTo(w - pad.r, y(v)); ctx.stroke(); }
  ctx.setLineDash([]);

  // Лінії даних
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  for (const s of series) {
    ctx.strokeStyle = s.color;
    ctx.beginPath();
    s.values.forEach((v, i) => { if (i === 0) ctx.moveTo(x(t[i]), y(v)); else ctx.lineTo(x(t[i]), y(v)); });
    ctx.stroke();
  }
}

function drawAll(root, a) {
  drawChart(root.querySelector('#angles'), a.t,
    [{ values: a.roll, color: COLORS.roll }, { values: a.pitch, color: COLORS.pitch }]);
  drawChart(root.querySelector('#gyro'), a.t,
    [{ values: a.gx, color: COLORS.gx }, { values: a.gy, color: COLORS.gy }, { values: a.gz, color: COLORS.gz }],
    [a.threshold, -a.threshold]);
}

export function createCharts(root) {
  build(root);
  return {
    // history — масив вимірів {t, roll, pitch, gx, gy, gz}; threshold — поріг стабільності
    update(history, threshold) {
      if (history.length < 2) return;
      const tEnd = history[history.length - 1].t;
      const pick = (k) => history.map((h) => h[k]);
      last = { t: history.map((h) => h.t - tEnd), roll: pick('roll'), pitch: pick('pitch'),
               gx: pick('gx'), gy: pick('gy'), gz: pick('gz'), threshold };
      drawAll(root, last);
    },
  };
}
