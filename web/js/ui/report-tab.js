// Розділ «Звіт»: підсумок за секторами, створення PDF, попередні звіти, лог тестування.

import { GREEN, RED, YELLOW, bySector, sectorLevel } from '../ai/stats.js';
import { SECTOR_NAMES } from '../config.js';
import { buildReport, downloadBlob } from '../report/report.js';
import { deleteReport, getActiveSurveyId, getSurvey, listReports, listTiming } from '../store/db.js';
import { pill } from './art.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderReportTab(root) {
  root.innerHTML = `
    <h3>PDF-звіт</h3>
    <p id="rp-survey"></p>
    <div class="sector-grid" id="rp-grid"></div>
    <div>${pill('0 підтверджених', GREEN)}${pill('1–2', YELLOW)}${pill('3 і більше', RED)}</div>
    <details class="box"><summary>Таблиця за секторами</summary><div id="rp-table"></div></details>
    <div id="rp-warn"></div>
    <div class="row"><button class="btn primary" id="rp-build">Сформувати PDF-звіт</button></div>
    <div id="rp-result"></div>
    <h4>Попередні звіти</h4>
    <div id="rp-list"></div>
    <details class="box"><summary>Лог тестування (час роботи)</summary><div id="rp-timing"></div></details>`;
  const $ = (id) => root.querySelector('#' + id);

  async function draw() {
    const surveyId = await getActiveSurveyId();
    const survey = await getSurvey(surveyId);
    $('rp-survey').innerHTML = `Обстеження: <b>${esc(survey.name)}</b> (змінити — у бічній панелі ліворуч)`;
    const sectors = await bySector(surveyId);
    $('rp-grid').innerHTML = SECTOR_NAMES.map((n) => {
      const s = sectors[n];
      return `<div class="sector-tile" style="border-top-color:${s.color}"><b>${n}</b>
        <span>підтв. ${s.confirmed} · знімків ${s.images}</span></div>`;
    }).join('');
    const keys = [...SECTOR_NAMES, 'none'];
    $('rp-table').innerHTML = `<table class="tbl"><tr><th>Сектор</th><th>Знімків</th><th>Підтверджено</th>
      <th>Відхилено</th><th>Не перевірено</th><th>Рівень</th></tr>` +
      keys.map((k) => {
        const s = sectors[k];
        return `<tr><td>${k === 'none' ? 'без сектора' : k}</td><td>${s.images}</td><td>${s.confirmed}</td>
          <td>${s.rejected}</td><td>${s.pending}</td><td>${k === 'none' ? '—' : sectorLevel(s.confirmed)}</td></tr>`;
      }).join('') + '</table>';
    const pending = Object.values(sectors).reduce((a, s) => a + s.pending, 0);
    $('rp-warn').innerHTML = pending
      ? `<div class="alert warn">Ще не перевірено знахідок: ${pending}. Їх можна перевірити в розділі «AI-аналіз» — у звіті вони будуть в окремому списку.</div>` : '';
    await drawList();
    await drawTiming();
  }

  async function drawList() {
    const reports = await listReports();
    $('rp-list').innerHTML = reports.length
      ? reports.slice(0, 10).map((r) => `<div class="row" data-id="${r.id}">
          <span>${new Date(r.time).toLocaleString('uk-UA')} · ${esc(r.name)}</span>
          <button class="btn" data-act="get">Завантажити</button>
          <button class="btn" data-act="del">Видалити</button></div>`).join('')
      : '<p class="caption">Звітів ще немає.</p>';
  }

  async function drawTiming() {
    const rows = await listTiming();
    const avg = (kind) => {
      const xs = rows.filter((r) => r.kind === kind).map((r) => r.ms);
      return xs.length ? `${(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(0)} мс (разів: ${xs.length})` : '—';
    };
    $('rp-timing').innerHTML = `<p>Середній час аналізу кадру: <b>${avg('аналіз кадру')}</b><br>
      Середній час формування звіту: <b>${avg('PDF-звіт')}</b></p>` +
      (rows.length ? `<table class="tbl"><tr><th>Час</th><th>Що</th><th>мс</th><th>Примітка</th></tr>` +
        rows.slice(-20).reverse().map((r) => `<tr><td>${new Date(r.time).toLocaleString('uk-UA')}</td><td>${esc(r.kind)}</td>
          <td>${r.ms}</td><td>${esc(r.note)}</td></tr>`).join('') + '</table>' +
        '<div class="row"><button class="btn" id="rp-csv">Завантажити лог (CSV)</button></div>' : '');
    $('rp-csv')?.addEventListener('click', () => {
      const csv = 'time,kind,ms,image,note\n' + rows.map((r) =>
        [r.time, r.kind, r.ms, r.imageId, r.note].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
      downloadBlob(new Blob(['﻿' + csv], { type: 'text/csv' }), 'timing.csv');
    });
  }

  $('rp-build').addEventListener('click', async () => {
    const btn = $('rp-build');
    btn.disabled = true;
    $('rp-result').innerHTML = '<p class="caption">Формую звіт…</p>';
    try {
      const { blob, name, ms } = await buildReport(await getActiveSurveyId());
      downloadBlob(blob, name);
      $('rp-result').innerHTML = `<div class="alert info">Готово за ${ms.toFixed(0)} мс: <b>${esc(name)}</b>.
        Чайка віднесла звіт у папку «Завантаження».</div>`;
      await drawList();
      await drawTiming();
    } catch (e) {
      $('rp-result').innerHTML = `<div class="alert error">Не вдалося створити звіт: ${esc(e.message)}</div>`;
    } finally {
      btn.disabled = false;
    }
  });

  $('rp-list').addEventListener('click', async (e) => {
    const act = e.target.dataset.act;
    if (!act) return;
    const id = Number(e.target.closest('[data-id]').dataset.id);
    const r = (await listReports()).find((x) => x.id === id);
    if (!r) return;
    if (act === 'get') downloadBlob(r.blob, r.name);
    if (act === 'del' && confirm(`Видалити звіт ${r.name}?`)) { await deleteReport(id); drawList(); }
  });

  window.addEventListener('images-changed', draw);
  window.addEventListener('survey-changed', draw);
  draw();
}

