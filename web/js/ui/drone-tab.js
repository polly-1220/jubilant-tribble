// Розділ «Чайка»: підключення дрона, великий індикатор «СТАБІЛЬНО», авіагоризонт,
// числа (кути і гіроскоп) та графіки за останні 10 секунд.

import { COLORS, GYRO_THRESHOLD_DEFAULT, STABLE_HOLD_SEC } from '../config.js';
import { droneReader } from '../drone/reader.js';
import { emptyHtml, pill } from './art.js';
import { createCharts } from './charts.js';
import { createHorizon } from './horizon.js';

const fmt = (v, digits = 1) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(digits);

export function renderDroneTab(root) {
  root.innerHTML = `
    <h3>Дрон «Чайка»: нахил і стабільність</h3>
    <p class="caption">Перед підключенням натисни «Disconnect» у Betaflight Configurator у Chrome
      (або закрий його вкладку), інакше порт буде зайнятий.</p>
    <div class="row">
      <button class="btn primary" id="drone-connect">Підключити</button>
      <button class="btn" id="drone-disconnect">Від'єднати</button>
    </div>
    <div class="slider">
      <label for="drone-threshold">Поріг стабільності, °/с (менше — суворіше)
        <output id="drone-threshold-out"></output></label>
      <input type="range" id="drone-threshold" min="1" max="60" step="1" value="${GYRO_THRESHOLD_DEFAULT}"
        title="«СТАБІЛЬНО» — коли гіроскоп по всіх осях нижче порогу протягом ${STABLE_HOLD_SEC * 1000} мс.">
    </div>
    <div id="drone-state"></div>
    <div id="drone-live" hidden>
      <div class="rb-status" id="drone-status"><b></b><small></small></div>
      <div class="drone-live">
        <div id="drone-horizon"></div>
        <div class="metrics">
          <div class="metric"><div class="lbl">Крен (roll)</div><div class="val" data-k="roll"></div></div>
          <div class="metric"><div class="lbl">Нахил (pitch)</div><div class="val" data-k="pitch"></div></div>
          <div class="metric"><div class="lbl">Рискання (yaw)</div><div class="val" data-k="yaw"></div></div>
          <div class="metric"><div class="lbl">Гіро X</div><div class="val" data-k="gx"></div></div>
          <div class="metric"><div class="lbl">Гіро Y</div><div class="val" data-k="gy"></div></div>
          <div class="metric"><div class="lbl">Гіро Z</div><div class="val" data-k="gz"></div></div>
        </div>
      </div>
      <div id="drone-charts" style="margin-top:16px"></div>
    </div>`;

  const slider = root.querySelector('#drone-threshold');
  const sliderOut = root.querySelector('#drone-threshold-out');
  const onSlide = () => {
    sliderOut.textContent = Number(slider.value).toFixed(0);
    droneReader.setThreshold(Number(slider.value));
  };
  slider.addEventListener('input', onSlide);
  onSlide();

  root.querySelector('#drone-connect').addEventListener('click', () => droneReader.start(true));
  root.querySelector('#drone-disconnect').addEventListener('click', () => droneReader.stop());

  const stateBox = root.querySelector('#drone-state');
  const live = root.querySelector('#drone-live');
  const status = root.querySelector('#drone-status');
  const horizon = createHorizon(root.querySelector('#drone-horizon'));
  const charts = createCharts(root.querySelector('#drone-charts'));
  const values = Object.fromEntries([...root.querySelectorAll('[data-k]')].map((el) => [el.dataset.k, el]));
  let lastState = '';

  // Оновлюємо екран 10 разів на секунду (прилад нахилу — плавно, 60 разів, сам)
  function refresh() {
    const snap = droneReader.snapshot();
    let state, html = '';
    if (!snap.running) {
      state = 'off';
      html = emptyHtml(snap.error
        ? `<b>Дрон не підключено.</b><br>${snap.error}`
        : '<b>Дрон не підключено.</b><br>Натисни «Підключити» і вибери дрон у вікні Chrome.');
    } else if (snap.error) {
      state = 'error:' + snap.error;
      html = `<div class="alert error">${snap.error}</div><p class="caption">Програма пробує підключитися знову кожні 2 секунди.</p>`;
    } else if (!snap.latest) {
      state = 'wait';
      html = '<p>Чекаю перших даних від дрона…</p>';
    } else {
      state = 'live:' + snap.fcInfo;
      html = pill(`підключено · ${snap.fcInfo}`, COLORS.green);
    }
    if (state !== lastState) {      // перемальовуємо текст лише коли стан змінився
      stateBox.innerHTML = html;
      lastState = state;
    }
    live.hidden = !(snap.running && !snap.error && snap.latest);
    if (live.hidden) return;

    const d = snap.latest;
    const color = d.stable ? COLORS.green : COLORS.red;
    status.style.borderLeftColor = color;
    status.querySelector('b').style.color = color;
    status.querySelector('b').textContent = d.stable ? `СТАБІЛЬНО · ${d.stableFor.toFixed(1)} с` : 'НЕСТАБІЛЬНО';
    status.querySelector('small').textContent = d.stable
      ? 'Гіроскоп нижче порогу — можна знімати.'
      : 'Гіроскоп вище порогу — тримай дрон рівніше.';

    values.roll.textContent = `${fmt(d.roll)}°`;
    values.pitch.textContent = `${fmt(d.pitch)}°`;
    values.yaw.textContent = `${d.yaw.toFixed(0)}°`;
    values.gx.textContent = `${fmt(d.gx)} °/с`;
    values.gy.textContent = `${fmt(d.gy)} °/с`;
    values.gz.textContent = `${fmt(d.gz)} °/с`;

    horizon.set(d.roll, d.pitch, d.stable);
    charts.update(snap.history, Number(slider.value));
  }
  setInterval(refresh, 100);
  refresh();
}
