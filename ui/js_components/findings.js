// Картки знахідок для перевірки людиною (розділ «AI-аналіз»).
// Кожна картка: фрагмент фото, статус, смужка впевненості, розміри,
// кнопки «Підтвердити» / «Відхилити» / «Скинути» і поле для коментаря.
// Рішення людини JS відправляє в Python, а Python записує його в базу даних.

import { setValue } from './protocol.js';

const STATUS = {
  'очікує': '#FFC83D',
  'підтверджено': '#FF4D6D',
  'відхилено': '#B4BFCC',
};

function esc(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Кожна подія має свій id, щоб Python не виконав ту саму дію двічі
function send(action, n, extra = {}) {
  setValue({ id: `${Date.now()}-${Math.random()}`, action, n, ...extra });
}

function card(f, note) {
  const pct = Math.round(Math.max(0, Math.min(1, f.confidence)) * 100);
  const btn = (action, label, status) =>
    `<button data-action="${action}" data-status="${status}" ${f.status === status ? 'disabled' : ''}>${label}</button>`;
  return `
    <div class="fd-card" data-n="${f.n}">
      <img src="${f.crop}" alt="Знахідка №${f.n}">
      <div class="fd-body">
        <div class="fd-title">Знахідка №${f.n}
          <span class="fd-pill"><i style="background:${STATUS[f.status] || '#ccc'}"></i>${esc(f.status)}</span></div>
        <div class="fd-meter"><div class="fd-bar"><i style="width:${pct}%"></i></div><b>${f.confidence.toFixed(2)}</b></div>
        <div class="fd-note">${esc(note)}</div>
        <div class="fd-note">Довжина ≈ ${Math.round(f.length_px)} px · площа маски ${f.area_px} px</div>
        <div class="fd-buttons">
          ${btn('status', '✓ Підтвердити', 'підтверджено')}
          ${btn('status', '✕ Відхилити', 'відхилено')}
          ${btn('status', '↺ Скинути', 'очікує')}
        </div>
        <label class="fd-label">Коментар
          <textarea rows="2" placeholder="напр.: тріщина в штукатурці біля вікна">${esc(f.comment)}</textarea>
        </label>
        <div class="fd-saved">Коментар збережено</div>
      </div>
    </div>`;
}

const CSS = `
  <style>
    .fd-list { display: flex; flex-direction: column; gap: 12px; }
    .fd-card { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 16px;
      background: #fff; border: 1px solid #D3DDEA; border-radius: 10px; padding: 12px; }
    @media (max-width: 640px) { .fd-card { grid-template-columns: 1fr; } }
    .fd-card img { width: 100%; border-radius: 8px; display: block; }
    .fd-title { display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 16px; }
    .fd-pill { display: inline-flex; align-items: center; gap: 6px; padding: 2px 10px; border: 1px solid #D3DDEA;
      border-radius: 6px; font-size: 12px; font-weight: 600; }
    .fd-pill i { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
    .fd-meter { display: flex; align-items: center; gap: 10px; margin: 8px 0 2px; }
    .fd-bar { flex: 1; height: 8px; background: #E4EBF4; border-radius: 4px; overflow: hidden; }
    .fd-bar i { display: block; height: 100%; background: #1E6BFF; border-radius: 4px; }
    .fd-meter b { font-variant-numeric: tabular-nums; }
    .fd-note { font-size: 12px; color: #5E7391; margin-top: 2px; }
    .fd-buttons { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 10px 0; }
    .fd-buttons button { font: inherit; font-size: 13px; font-weight: 600; padding: 7px 8px; border-radius: 8px;
      border: 1px solid #C3D0E1; background: #fff; color: #0F2A4A; cursor: pointer; }
    .fd-buttons button:hover:not(:disabled) { border-color: #1E6BFF; color: #1E6BFF; }
    .fd-buttons button:disabled { opacity: .45; cursor: default; }
    .fd-label { font-size: 12px; font-weight: 600; color: #5E7391; display: block; }
    .fd-label textarea { display: block; width: 100%; box-sizing: border-box; margin-top: 4px; font: inherit; font-size: 13px;
      color: #0F2A4A; border: 1px solid #C3D0E1; border-radius: 8px; padding: 6px 8px; background: #F7FAFE; resize: vertical; }
    .fd-label textarea:focus { outline: 2px solid #1E6BFF33; border-color: #1E6BFF; }
    .fd-saved { font-size: 12px; color: #16B877; margin-top: 4px; opacity: 0; transition: opacity .2s; }
    .fd-saved.show { opacity: 1; }
  </style>`;

export function renderFindings(root, args) {
  // Не перемальовуємо, поки людина друкує коментар (інакше текст зникне)
  if (root.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA') return;

  const list = args.findings || [];
  root.innerHTML = CSS + `<div class="fd-list">${list.map((f) => card(f, args.note || '')).join('')}</div>`;

  root.querySelectorAll('.fd-card').forEach((el) => {
    const n = Number(el.dataset.n);
    el.querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => {
        el.querySelectorAll('button').forEach((x) => { x.disabled = true; });   // захист від подвійного кліку
        send('status', n, { status: b.dataset.status });
      });
    });
    const area = el.querySelector('textarea');
    const saved = el.querySelector('.fd-saved');
    const original = area.value;
    const save = () => {
      if (area.value === original) return;
      send('comment', n, { comment: area.value });
      saved.classList.add('show');
    };
    area.addEventListener('blur', save);
    // Enter — зберегти, Shift+Enter — новий рядок
    area.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); area.blur(); } });
  });
}
