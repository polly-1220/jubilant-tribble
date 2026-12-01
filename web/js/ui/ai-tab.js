// Розділ «AI-аналіз»: пошук тріщин і перевірка кожної знахідки людиною.

import {
  CONFIRMED, PENDING, REJECTED, STATUS_COLORS, analyze, counts, cropFinding,
  hasSavedModel, modelInfo, removeModel, renderAnnotated, setModelFile, setReview,
} from '../ai/analysis.js';
import { COLORS } from '../config.js';
import { getActiveSurveyId, getImage, listImages } from '../store/db.js';
import { emptyHtml, pill } from './art.js';

const CONF_NOTE = 'Впевненість моделі, не оцінка небезпеки.';
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const statusPill = (status, count) => pill(count === undefined ? status : `${status}: ${count}`, STATUS_COLORS[status]);

export function renderAiTab(root) {
  root.innerHTML = `
    <h3>AI-аналіз і перевірка людиною</h3>
    <div id="ai-model"></div>
    <details class="box">
      <summary>AI-модель (файл .onnx)</summary>
      <p class="caption">Модель YOLO-seg, навчена в Ultralytics на фото тріщин і експортована командою
        <code>yolo export model=best.pt format=onnx</code>. Файл зберігається в цьому браузері.
        Поки моделі немає, працює заглушка.</p>
      <div class="row">
        <input type="file" id="ai-model-file" accept=".onnx">
        <button class="btn" id="ai-model-remove">Прибрати модель</button>
      </div>
      <div id="ai-model-msg"></div>
    </details>

    <div id="ai-empty"></div>
    <div id="ai-main" hidden>
      <div class="panel">
        <div class="slider"><label for="ai-conf">Мінімальна впевненість моделі <output id="ai-conf-out"></output></label>
          <input type="range" id="ai-conf" min="0.05" max="0.95" step="0.05" value="0.25"
            title="Знахідки з меншою впевненістю не показуються. Впевненість моделі, не оцінка небезпеки."></div>
        <label class="switch"><input type="checkbox" id="ai-skip" checked><span>Пропускати кадри «перезняти»</span></label>
        <div class="row"><button class="btn primary" id="ai-run"></button></div>
        <div id="ai-progress"></div>
      </div>
      <div class="rb-stats" id="ai-stats"></div>
      <div id="ai-review-progress"></div>

      <div id="ai-review" hidden>
        <hr class="sep">
        <h4>Перевірка знахідок</h4>
        <label class="field">Знімок<select id="ai-image"></select></label>
        <div class="ai-review-grid">
          <div><img id="ai-annotated" alt="Розмічений знімок" style="width:100%; border-radius:8px"></div>
          <div><dl class="rb-kv" id="ai-kv"></dl>
            <button class="btn" id="ai-rerun">Проаналізувати знову</button></div>
        </div>
        <div id="ai-findings"></div>
      </div>
    </div>`;

  const $ = (id) => root.querySelector('#' + id);
  let selected = null;     // id знімка, який перевіряємо
  let busy = false;
  let urls = [];

  // ---------- Модель ----------
  async function drawModel() {
    const info = modelInfo();
    const saved = await hasSavedModel();
    $('ai-model').innerHTML = info.loaded
      ? pill(`модель: ${esc(info.name)}`, COLORS.green)
      : pill('модель: заглушка (не AI)', COLORS.yellow) +
        `<p class="caption">${saved && !info.error ? 'AI-модель підключиться під час першого аналізу.'
          : 'AI-моделі ще немає, тому працює простий алгоритм пошуку темних ліній. Його числа «впевненості» умовні.'}</p>`;
    $('ai-model-msg').innerHTML = info.error ? `<div class="alert error">${esc(info.error)}</div>` : '';
  }
  $('ai-model-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    $('ai-model-msg').innerHTML = '<p class="caption">Перевіряю модель…</p>';
    try {
      await setModelFile(file);
      $('ai-model-msg').innerHTML = `<div class="alert info">Модель «${esc(file.name)}» підключено.</div>`;
    } catch (err) {
      $('ai-model-msg').innerHTML = `<div class="alert error">Модель не відкрилась: ${esc(err.message)}</div>`;
    }
    e.target.value = '';
    drawModel();
  });
  $('ai-model-remove').addEventListener('click', async () => {
    await removeModel();
    $('ai-model-msg').innerHTML = '<div class="alert info">Модель прибрано — працює заглушка.</div>';
    drawModel();
  });

  // ---------- Параметри ----------
  const conf = $('ai-conf');
  const confOut = $('ai-conf-out');
  conf.addEventListener('input', () => { confOut.textContent = Number(conf.value).toFixed(2); });
  confOut.textContent = Number(conf.value).toFixed(2);
  $('ai-skip').addEventListener('change', draw);

  async function newImages(items) {
    return items.filter((m) => !m.analysis && (m.quality.ok || !$('ai-skip').checked));
  }

  $('ai-run').addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    const items = await newImages(await listImages(await getActiveSurveyId()));
    const bar = $('ai-progress');
    try {
      for (let i = 0; i < items.length; i++) {
        bar.innerHTML = progressHtml(i / items.length, `Чайка придивляється до знімка ${i + 1} з ${items.length}…`);
        await analyze(items[i].id, Number(conf.value));
      }
      bar.innerHTML = '';
    } catch (err) {
      bar.innerHTML = `<div class="alert error">Помилка аналізу: ${esc(err.message)}</div>`;
    } finally {
      busy = false;
      drawModel();
      draw();
    }
  });

  $('ai-rerun').addEventListener('click', async () => {
    if (!selected || busy) return;
    if (!confirm('Проаналізувати знову? Попередні рішення щодо знахідок цього знімка буде скинуто.')) return;
    busy = true;
    try { await analyze(selected, Number(conf.value)); } catch (err) { alert('Помилка аналізу: ' + err.message); }
    busy = false;
    draw();
  });

  function progressHtml(part, text) {
    return `<div class="progress"><i style="width:${Math.round(part * 100)}%"></i></div><p class="caption">${text}</p>`;
  }

  // ---------- Загальна картина ----------
  async function draw() {
    const items = await listImages(await getActiveSurveyId());
    $('ai-empty').innerHTML = items.length ? '' : emptyHtml('Ще немає знімків. Зроби їх у розділі «Зйомка».');
    $('ai-main').hidden = items.length === 0;
    if (!items.length) return;

    const fresh = await newImages(items);
    $('ai-run').textContent = `Аналізувати нові знімки · ${fresh.length}`;
    $('ai-run').disabled = fresh.length === 0 || busy;

    const analyzed = items.filter((m) => m.analysis);
    const total = { [PENDING]: 0, [CONFIRMED]: 0, [REJECTED]: 0 };
    for (const m of analyzed) for (const [k, v] of Object.entries(counts(m))) total[k] += v;
    const card = (label, value, color) =>
      `<div class="rb-stat" style="--c:${color}"><div class="lbl">${label}</div><div class="val">${value}</div></div>`;
    $('ai-stats').innerHTML =
      card('Проаналізовано', `${analyzed.length}<small> / ${items.length}</small>`, COLORS.blue) +
      card('Чекають перевірки', total[PENDING], STATUS_COLORS[PENDING]) +
      card('Підтверджено', total[CONFIRMED], STATUS_COLORS[CONFIRMED]) +
      card('Відхилено', total[REJECTED], STATUS_COLORS[REJECTED]);

    const found = total[PENDING] + total[CONFIRMED] + total[REJECTED];
    const checked = found - total[PENDING];
    $('ai-review-progress').innerHTML = found
      ? progressHtml(checked / found, `Перевірено людиною: ${checked} з ${found} знахідок`) +
        (checked === found ? '<div class="alert info">Усі знахідки перевірено. Чайка задоволена і пішла по хліб.</div>' : '')
      : '';

    $('ai-review').hidden = analyzed.length === 0;
    if (!analyzed.length) return;
    // список знімків (вибраний не «перескакує» після рішень)
    if (!analyzed.some((m) => m.id === selected)) selected = analyzed[0].id;
    $('ai-image').innerHTML = analyzed.map((m) =>
      `<option value="${m.id}" ${m.id === selected ? 'selected' : ''}>${new Date(m.time).toLocaleString('uk-UA')} · ` +
      `${m.sector.name || 'сектор ?'} · знахідок ${m.analysis.findings.length}</option>`).join('');
    await drawReview();
  }

  $('ai-image').addEventListener('change', () => { selected = $('ai-image').value; drawReview(); });

  // ---------- Перевірка одного знімка ----------
  async function drawReview() {
    const image = await getImage(selected);
    if (!image?.analysis) return;
    const a = image.analysis;
    const annotated = await renderAnnotated(image);
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    const blob = await new Promise((r) => annotated.toBlob(r, 'image/jpeg', 0.9));
    const url = URL.createObjectURL(blob);
    urls.push(url);
    $('ai-annotated').src = url;

    const c = counts(image);
    const q = image.quality;
    const kv = [
      ['Сектор', image.sector.name || 'не визначено'],
      ['Знахідки', statusPill(PENDING, c[PENDING]) + statusPill(CONFIRMED, c[CONFIRMED]) + statusPill(REJECTED, c[REJECTED])],
      ['Якість кадру', q.ok ? 'добра' : 'перезняти: ' + q.reasons.join(', ')],
      ['Модель', esc(a.model)],
      ['Час аналізу', `${a.ms.toFixed(0)} мс`],
      ['Поріг', String(a.confThreshold)],
    ];
    $('ai-kv').innerHTML = kv.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');

    const box = $('ai-findings');
    if (!a.findings.length) {
      box.innerHTML = emptyHtml('<b>На цьому знімку тріщин не знайдено.</b>');
      return;
    }
    box.innerHTML = a.findings.map((f) => `
      <div class="fd-card" data-n="${f.n}">
        <div class="fd-crop"></div>
        <div>
          <div class="fd-title">Знахідка №${f.n} ${statusPill(f.status)}</div>
          <div class="rb-meter"><div class="bar"><i style="width:${Math.round(f.confidence * 100)}%"></i></div><b>${f.confidence.toFixed(2)}</b></div>
          <p class="caption">${CONF_NOTE}<br>Довжина ≈ ${Math.round(f.lengthPx)} px · площа маски ${f.areaPx} px</p>
          <div class="fd-buttons">
            <button class="btn" data-status="${CONFIRMED}" ${f.status === CONFIRMED ? 'disabled' : ''}>Підтвердити</button>
            <button class="btn" data-status="${REJECTED}" ${f.status === REJECTED ? 'disabled' : ''}>Відхилити</button>
            <button class="btn" data-status="${PENDING}" ${f.status === PENDING ? 'disabled' : ''}>Скинути</button>
          </div>
          <label class="field">Коментар (Enter — зберегти)
            <textarea rows="2" placeholder="напр.: тріщина в штукатурці біля вікна">${esc(f.comment)}</textarea></label>
          <p class="caption fd-saved" hidden>Коментар збережено</p>
        </div>
      </div>`).join('');
    box.querySelectorAll('.fd-card').forEach((el) => {
      const f = a.findings.find((x) => x.n === Number(el.dataset.n));
      el.querySelector('.fd-crop').append(cropFinding(annotated, f));
    });
  }

  // Кнопки статусу і коментарі
  $('ai-findings').addEventListener('click', async (e) => {
    const status = e.target.dataset.status;
    if (!status) return;
    const n = Number(e.target.closest('.fd-card').dataset.n);
    e.target.closest('.fd-buttons').querySelectorAll('button').forEach((b) => { b.disabled = true; });
    await setReview(selected, n, { status });
  });
  $('ai-findings').addEventListener('keydown', (e) => {
    if (e.target.tagName === 'TEXTAREA' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.blur(); }
  });
  $('ai-findings').addEventListener('focusout', async (e) => {
    if (e.target.tagName !== 'TEXTAREA') return;
    const card = e.target.closest('.fd-card');
    const n = Number(card.dataset.n);
    const image = await getImage(selected);
    const f = image?.analysis?.findings.find((x) => x.n === n);
    if (!f || f.comment === e.target.value) return;
    card.querySelector('.fd-saved').hidden = false;
    await setReview(selected, n, { comment: e.target.value });
  });

  window.addEventListener('images-changed', () => { if (!busy) draw(); });
  window.addEventListener('survey-changed', () => { selected = null; draw(); });
  drawModel();
  draw();
}

