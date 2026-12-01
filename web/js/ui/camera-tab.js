// Розділ «Зйомка»: вебкамера, автозйомка, кнопка знімка, імпорт фото, галерея знімків.

import { AUTO_SHOT_AFTER_SEC, AUTO_SHOT_MIN_INTERVAL, COLORS, SECTOR_NAMES } from '../config.js';
import { Camera } from '../camera/camera.js';
import { analyzeCanvas, importFile, saveCapture } from '../camera/captures.js';
import { droneReader } from '../drone/reader.js';
import { deleteImage, getActiveSurveyId, listImages, notifyChanged, updateImage } from '../store/db.js';
import { qualitySettings } from '../vision/quality.js';
import { drawMarkers } from '../vision/sector.js';
import { emptyHtml, pill } from './art.js';

const NO_SECTOR = '— не визначено —';
const fmt = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderCameraTab(root) {
  root.innerHTML = `
    <h3>Зйомка макета</h3>
    <div class="row">
      <label class="field">Камера <select id="cam-select"><option value="">камера за замовчуванням</option></select></label>
      <button class="btn primary" id="cam-on">Увімкнути камеру</button>
      <button class="btn" id="cam-off">Вимкнути камеру</button>
    </div>
    <label class="switch"><input type="checkbox" id="cam-auto">
      <span>Автозйомка: знімок, коли дрон «СТАБІЛЬНО» вже ${AUTO_SHOT_AFTER_SEC} с</span></label>
    <p class="caption">Не частіше ніж раз на ${AUTO_SHOT_MIN_INTERVAL} с. Наступний автознімок — після того, як дрон знову похитнеться і стане рівно.</p>

    <details class="box">
      <summary>Пороги якості кадру</summary>
      <div class="slider"><label>Мінімальна різкість <output id="q-sharp-out"></output></label>
        <input type="range" id="q-sharp" min="10" max="500" step="10" value="${qualitySettings.sharpnessMin}"
          title="Дисперсія Лапласіана. Менше цього числа — кадр «розмитий»."></div>
      <div class="slider"><label>Найтемніше допустиме (0–255) <output id="q-bmin-out"></output></label>
        <input type="range" id="q-bmin" min="0" max="255" step="5" value="${qualitySettings.brightnessMin}"></div>
      <div class="slider"><label>Найсвітліше допустиме (0–255) <output id="q-bmax-out"></output></label>
        <input type="range" id="q-bmax" min="0" max="255" step="5" value="${qualitySettings.brightnessMax}"></div>
    </details>

    <div id="cam-error"></div>
    <div id="cam-empty"></div>
    <div class="cam-live" id="cam-live" hidden>
      <div class="cam-view"><video id="cam-video" playsinline muted></video><canvas id="cam-overlay"></canvas></div>
      <div class="cam-side">
        <div id="cam-drone"></div>
        <p id="cam-numbers" class="caption"></p>
        <div id="cam-quality"></div>
        <div id="cam-sector"></div>
        <button class="btn primary" id="cam-shot" style="width:100%; margin-top:12px">Зробити знімок</button>
        <p class="caption" id="cam-last"></p>
      </div>
    </div>

    <details class="box">
      <summary>Імпорт фото з телефона</summary>
      <p class="caption">Підходять JPG і PNG. Фото iPhone у форматі HEIC треба спершу зберегти як JPEG
        (Налаштування → Камера → Формати → «Найсумісніший»).</p>
      <input type="file" id="imp-files" accept="image/jpeg,image/png" multiple>
      <div id="imp-result"></div>
    </details>

    <div class="row" style="justify-content:space-between; margin-top:18px">
      <h4 id="gal-title" style="margin:0">Знімки</h4>
    </div>
    <div class="gallery" id="gallery"></div>
    <div class="row"><button class="btn" id="gal-more" hidden>Показати ще</button></div>`;

  const $ = (id) => root.querySelector('#' + id);
  const video = $('cam-video');
  const overlay = $('cam-overlay');
  const camera = new Camera(video);
  let shotThisEpisode = false;    // уже зняли в цьому «епізоді» стабільності
  let lastShotAt = 0;
  let busy = false;               // знімок зберігається — не починати новий
  let live = { quality: null, sector: null };

  // ---------- Пороги якості ----------
  const bind = (id, key) => {
    const input = $(id), out = $(id + '-out');
    const upd = () => { qualitySettings[key] = Number(input.value); out.textContent = input.value; };
    input.addEventListener('input', upd);
    upd();
  };
  bind('q-sharp', 'sharpnessMin');
  bind('q-bmin', 'brightnessMin');
  bind('q-bmax', 'brightnessMax');

  // ---------- Камера ----------
  async function fillCameraList() {
    const sel = $('cam-select');
    const current = sel.value;
    const cams = await Camera.list();
    sel.innerHTML = '<option value="">камера за замовчуванням</option>' +
      cams.map((c) => `<option value="${esc(c.id)}">${esc(c.label)}</option>`).join('');
    sel.value = cams.some((c) => c.id === current) ? current : '';
  }
  fillCameraList();

  function showState() {
    $('cam-error').innerHTML = camera.error ? `<div class="alert error">${esc(camera.error)}</div>` : '';
    $('cam-live').hidden = !camera.running;
    $('cam-empty').innerHTML = camera.running ? '' :
      emptyHtml('<b>Камера відпочиває.</b><br>Натисни «Увімкнути камеру» або імпортуй фото нижче.');
  }

  $('cam-on').addEventListener('click', async () => {
    await camera.start($('cam-select').value || undefined);
    await fillCameraList();   // після дозволу Chrome показує справжні назви камер
    showState();
  });
  $('cam-off').addEventListener('click', () => { camera.stop(); showState(); });
  $('cam-select').addEventListener('change', async () => {
    if (camera.running) { await camera.start($('cam-select').value || undefined); showState(); }
  });
  showState();

  // ---------- Знімок ----------
  async function takeShot(source) {
    if (busy) return;
    const frame = camera.grab();
    if (!frame) return;
    busy = true;
    try {
      const img = await saveCapture(frame, source, droneReader.latestSample());
      lastShotAt = performance.now() / 1000;
      const q = img.quality.ok ? 'якість добра' : 'перезняти: ' + img.quality.reasons.join(', ');
      $('cam-last').textContent = `Останній знімок (${source}): сектор ${img.sector.name || '?'}, ${q}`;
    } catch (e) {
      $('cam-last').textContent = 'Не вдалося зберегти знімок: ' + e.message;
    } finally {
      busy = false;
    }
  }
  $('cam-shot').addEventListener('click', () => takeShot('кнопка'));

  // ---------- Автозйомка: перевіряємо 10 разів на секунду ----------
  setInterval(() => {
    const sample = droneReader.latestSample();
    if (!sample || !sample.stable) { shotThisEpisode = false; return; }  // нестабільно — новий «епізод»
    const now = performance.now() / 1000;
    if ($('cam-auto').checked && camera.running && sample.stableFor >= AUTO_SHOT_AFTER_SEC
        && !shotThisEpisode && now - lastShotAt >= AUTO_SHOT_MIN_INTERVAL) {
      shotThisEpisode = true;
      takeShot('авто');
    }
  }, 100);

  // ---------- Живий аналіз кадру: якість і мітки 4 рази на секунду ----------
  let analyzing = false;
  setInterval(async () => {
    if (!camera.running || analyzing || root.closest('.section:not(.active)')) return;
    const frame = camera.grab();
    if (!frame) return;
    analyzing = true;
    try {
      const res = await analyzeCanvas(frame);
      live = res;
      // мітки поверх відео
      const w = video.clientWidth, h = video.clientHeight;
      overlay.width = w; overlay.height = h;
      const ctx = overlay.getContext('2d');
      ctx.clearRect(0, 0, w, h);
      drawMarkers(ctx, res.markers, w / frame.width);
    } catch (e) {
      $('cam-quality').innerHTML = `<div class="alert error">${esc(e.message)}</div>`;
    } finally {
      analyzing = false;
    }
    const q = live.quality;
    if (!q) return;
    $('cam-numbers').innerHTML = `Різкість: <b>${q.sharpness.toFixed(0)}</b> · Яскравість: <b>${q.brightness.toFixed(0)}</b>`;
    $('cam-quality').innerHTML = q.ok ? pill('кадр добрий', COLORS.green)
      : pill('перезняти: ' + q.reasons.join(', '), COLORS.red);
    $('cam-sector').innerHTML = live.sector.name ? pill(`сектор ${live.sector.name} · ArUco`, COLORS.blue)
      : pill('мітку не видно', '#BFCBDA');
  }, 250);

  // Стан дрона поруч із камерою
  setInterval(() => {
    const s = droneReader.latestSample();
    $('cam-drone').innerHTML = !s ? pill('дрон не підключений — автозйомка чекає', COLORS.yellow)
      : s.stable ? pill(`дрон: СТАБІЛЬНО · ${s.stableFor.toFixed(1)} с`, COLORS.green)
        : pill('дрон: НЕСТАБІЛЬНО', COLORS.red);
  }, 200);

  // ---------- Імпорт ----------
  $('imp-files').addEventListener('change', async (e) => {
    const files = [...e.target.files];
    const box = $('imp-result');
    box.innerHTML = '<p class="caption">Імпортую…</p>';
    let ok = 0;
    const errors = [];
    for (const f of files) {
      try { await importFile(f); ok++; } catch (err) { errors.push(err.message); }
    }
    box.innerHTML = `<div class="alert info">Імпортовано: ${ok}</div>` +
      errors.map((m) => `<div class="alert error">${esc(m)}</div>`).join('');
    e.target.value = '';
  });

  // ---------- Галерея ----------
  let showCount = 9;
  const urls = [];   // адреси картинок, які треба звільнити при перемальовуванні

  async function drawGallery() {
    const items = await listImages(await getActiveSurveyId());
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    $('gal-title').textContent = `Знімки · ${items.length}`;
    const gal = $('gallery');
    if (items.length === 0) {
      gal.innerHTML = emptyHtml('Знімків ще немає. Увімкни камеру або імпортуй фото.');
      $('gal-more').hidden = true;
      return;
    }
    gal.innerHTML = items.slice(0, showCount).map((m) => {
      const url = URL.createObjectURL(m.blob);
      urls.push(url);
      const q = m.quality;
      const pills = [
        q.ok ? pill(`якість добра · ${q.sharpness.toFixed(0)}`, COLORS.green) : pill('перезняти: ' + q.reasons.join(', '), COLORS.red),
        m.drone ? pill(`крен ${fmt(m.drone.roll)}° · нахил ${fmt(m.drone.pitch)}° · рискання ${m.drone.yaw.toFixed(0)}°`, '#7CD3FF')
          : pill('кути дрона: немає', '#BFCBDA'),
      ].join('');
      const options = [NO_SECTOR, ...SECTOR_NAMES]
        .map((n) => `<option ${n === (m.sector.name || NO_SECTOR) ? 'selected' : ''}>${n}</option>`).join('');
      return `<div class="gcard" data-id="${m.id}">
        <img src="${url}" alt="Знімок ${esc(m.time)}">
        <p class="caption">${new Date(m.time).toLocaleString('uk-UA')} · ${esc(m.source)}</p>
        <div>${pills}</div>
        <label class="field">Сектор${m.sector.method ? ` (${esc(m.sector.method)})` : ''}<select data-act="sector">${options}</select></label>
        <button class="btn" data-act="delete">Видалити</button>
      </div>`;
    }).join('');
    $('gal-more').hidden = items.length <= showCount;
  }

  $('gallery').addEventListener('change', async (e) => {
    if (e.target.dataset.act !== 'sector') return;
    const id = e.target.closest('.gcard').dataset.id;
    const name = e.target.value === NO_SECTOR ? null : e.target.value;
    await updateImage(id, (img) => { img.sector = { name, method: name ? 'вручну' : null, arucoIds: img.sector.arucoIds || [] }; });
    notifyChanged();
  });
  $('gallery').addEventListener('click', async (e) => {
    if (e.target.dataset.act !== 'delete') return;
    const id = e.target.closest('.gcard').dataset.id;
    if (!confirm('Видалити цей знімок? Відновити його не вийде.')) return;
    await deleteImage(id);
    notifyChanged();
  });
  $('gal-more').addEventListener('click', () => { showCount += 9; drawGallery(); });
  window.addEventListener('images-changed', drawGallery);
  window.addEventListener('survey-changed', drawGallery);
  drawGallery();
}
