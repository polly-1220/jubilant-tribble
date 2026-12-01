// Розділ «Схема фасаду»: креслення фасаду макета, поділене на сектори A1–C3.
// A — верхній ряд, C — нижній; 1–3 — колонки зліва направо (як ArUco-мітки ID 0–8).
// Колір сектора — за кількістю ПІДТВЕРДЖЕНИХ тріщин. Клікни сектор — нижче з'являться його знахідки.

import { CONFIRMED, PENDING, REJECTED, STATUS_COLORS, cropFinding, renderAnnotated } from '../ai/analysis.js';
import { GREEN, RED, YELLOW, bySector, sectorLevel } from '../ai/stats.js';
import { COLORS, SECTOR_NAMES } from '../config.js';
import { getActiveSurveyId, getImage } from '../store/db.js';
import { pill } from './art.js';
import { renderFacade } from './facade-view.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderFacadeTab(root) {
  root.innerHTML = `
    <h3>Схема фасаду</h3>
    <p class="caption">Фасад макета поділено на 9 секторів (як ArUco-мітки: ID 0–8 = A1…C3).
      Колір — за кількістю підтверджених тріщин.</p>
    <div class="panel">
      <div id="fc-scheme"></div>
      <div>${pill('0 підтверджених', GREEN)}${pill('1–2', YELLOW)}${pill('3 і більше', RED)}</div>
    </div>
    <div id="fc-sector"></div>
    <p class="caption" id="fc-nosector"></p>`;

  let selected = null;
  let sectors = null;

  async function draw() {
    sectors = await bySector(await getActiveSurveyId());
    const stats = Object.fromEntries(SECTOR_NAMES.map((n) => [n, sectors[n]]));
    renderFacade(root.querySelector('#fc-scheme'), {
      stats, selected,
      colors: { ink: COLORS.ink, muted: COLORS.muted, line: COLORS.line, blue: COLORS.blue },
      onSelect: (name) => { selected = name; drawSector(); },
    });
    const none = sectors.none.images;
    root.querySelector('#fc-nosector').textContent = none
      ? `Знімків без сектора: ${none}. Сектор можна вибрати вручну в розділі «Зйомка».` : '';
    drawSector();
  }

  async function drawSector() {
    const box = root.querySelector('#fc-sector');
    if (!selected) { box.innerHTML = ''; return; }
    const s = sectors[selected];
    box.innerHTML = `<h4>Сектор ${selected}</h4>
      <div>${pill(`знімків: ${s.images}`, COLORS.blue)}${pill(`${CONFIRMED}: ${s.confirmed}`, STATUS_COLORS[CONFIRMED])}` +
      `${pill(`${PENDING}: ${s.pending}`, STATUS_COLORS[PENDING])}${pill(`${REJECTED}: ${s.rejected}`, STATUS_COLORS[REJECTED])}` +
      `${pill(`рівень: ${sectorLevel(s.confirmed)}`, s.color)}</div>
      <div class="gallery" id="fc-findings" style="margin-top:12px"></div>
      <p class="caption">Змінити рішення можна в розділі «AI-аналіз».</p>`;
    if (!s.findings.length) {
      box.querySelector('#fc-findings').outerHTML = '<p class="caption">Знахідок у цьому секторі немає.</p>';
      return;
    }
    const order = { [CONFIRMED]: 0, [PENDING]: 1, [REJECTED]: 2 };
    const items = s.findings.slice().sort((a, b) => order[a.status] - order[b.status] || (a.imageTime < b.imageTime ? -1 : 1) || a.n - b.n);
    const grid = box.querySelector('#fc-findings');
    const annotatedCache = new Map();
    for (const f of items) {
      if (!annotatedCache.has(f.imageId)) annotatedCache.set(f.imageId, await renderAnnotated(await getImage(f.imageId)));
      const card = document.createElement('div');
      card.className = 'gcard';
      card.append(cropFinding(annotatedCache.get(f.imageId), f));
      card.insertAdjacentHTML('beforeend',
        `<div><b>№${f.n}</b> ${pill(f.status, STATUS_COLORS[f.status])}</div>
         <p class="caption">Знімок ${new Date(f.imageTime).toLocaleString('uk-UA')} · впевненість ${f.confidence.toFixed(2)}
           (впевненість моделі, не оцінка небезпеки)${f.comment ? `<br>Коментар: ${esc(f.comment)}` : ''}</p>`);
      grid.append(card);
    }
  }

  window.addEventListener('images-changed', draw);
  window.addEventListener('survey-changed', () => { selected = null; draw(); });
  draw();
}
