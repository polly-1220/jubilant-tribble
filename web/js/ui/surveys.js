// Бічна панель: вибір обстеження і створення нового.
// Обстеження — окрема «папка» знімків, наприклад «Макет школи, сторона А».

import { countImages, createSurvey, getActiveSurveyId, listSurveys, setActiveSurveyId } from '../store/db.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderSurveys(root) {
  root.innerHTML = `
    <label class="field">Нові знімки зберігаються в:<select id="sv-select"></select></label>
    <p class="caption" id="sv-count"></p>
    <details class="box">
      <summary>Нове обстеження</summary>
      <label class="field">Назва<input id="sv-name" placeholder="напр.: Макет школи, сторона А"></label>
      <label class="field">Примітки (необов'язково)<textarea id="sv-notes" rows="2"></textarea></label>
      <button class="btn primary" id="sv-create" disabled>Створити</button>
    </details>`;
  const sel = root.querySelector('#sv-select');
  const name = root.querySelector('#sv-name');
  const create = root.querySelector('#sv-create');

  async function draw() {
    const surveys = await listSurveys();
    const active = await getActiveSurveyId();
    sel.innerHTML = surveys.map((s) =>
      `<option value="${s.id}" ${s.id === active ? 'selected' : ''}>${esc(s.name)} (${s.createdAt.slice(0, 10)})</option>`).join('');
    root.querySelector('#sv-count').textContent = `Знімків у цьому обстеженні: ${await countImages(active)}`;
  }

  sel.addEventListener('change', async () => {
    await setActiveSurveyId(Number(sel.value));
    await draw();
    window.dispatchEvent(new CustomEvent('survey-changed'));
  });
  name.addEventListener('input', () => { create.disabled = !name.value.trim(); });
  create.addEventListener('click', async () => {
    await createSurvey(name.value, root.querySelector('#sv-notes').value);
    name.value = '';
    root.querySelector('#sv-notes').value = '';
    create.disabled = true;
    root.querySelector('details').open = false;
    await draw();
    window.dispatchEvent(new CustomEvent('survey-changed'));
  });
  window.addEventListener('images-changed', draw);
  draw();
}
